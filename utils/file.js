import { promises as fs } from "fs";
import path from "path";

/**
 * 通用错误处理函数
 * @param err
 */
function handleError(err) {
    logger.error(`错误: ${err.message}\n堆栈: ${err.stack}`);
    throw err;
}

/**
 * 异步的方式检查文件是否存在
 * @param filePath
 * @returns {Promise<boolean>}
 */
export async function checkFileExists(filePath) {
    try {
        await fs.access(filePath);
        return true; // 文件存在
    } catch (error) {
        return false; // 文件不存在
    }
}

/**
 * 检查文件是否存在并且删除
 * @param {string} file - 文件路径
 * @returns {Promise<void>}
 */
export async function checkAndRemoveFile(file) {
    try {
        await fs.access(file);
        await fs.unlink(file);
        logger.info(`文件 ${file} 删除成功。`);
    } catch (err) {
        if (err.code !== 'ENOENT') {
            handleError(err);
        }
    }
}

/**
 * 创建文件夹，如果不存在
 * @param {string} dir - 文件夹路径
 * @returns {Promise<void>}
 */
export async function mkdirIfNotExists(dir) {
    try {
        await fs.access(dir);
    } catch (err) {
        if (err.code === 'ENOENT') {
            await fs.mkdir(dir, { recursive: true });
            logger.info(`目录 ${dir} 创建成功。`);
        } else {
            handleError(err);
        }
    }
}

/**
 * 删除文件夹下所有文件和子文件夹
 * 保留根目录和群号文件夹，删除群号文件夹内的所有内容（包括子文件夹）
 * 特殊处理：群号文件夹下的 "tg" 文件夹会被保留，但会清理里面的文件
 * @param {string} folderPath - 文件夹路径
 * @param {number} depth - 当前深度。0=根目录(如data/rcmp4)，1=群号文件夹(需保留)，>=2=需要删除的子文件夹
 * @returns {Promise<{files: number, folders: number}>} 返回删除的文件数和文件夹数
 */
export async function deleteFolderRecursive(folderPath, depth = 0) {
    try {
        const files = await readCurrentDir(folderPath);
        let deletedFiles = 0;
        let deletedFolders = 0;

        const actions = files.map(async (file) => {
            const curPath = path.join(folderPath, file);
            const stat = await fs.lstat(curPath);
            if (stat.isDirectory()) {
                // 递归删除子文件夹内容
                const subResult = await deleteFolderRecursive(curPath, depth + 1);

                // 判断是否需要删除当前文件夹
                // depth 0 = 根目录 (data/rcmp4)，保留
                // depth 1 = 群号文件夹 (575663150)，保留，但其子文件夹需要判断
                // depth >= 2 = 视频标题文件夹等，删除

                // 特殊处理：群号文件夹（depth=1）下的 "tg" 文件夹保留
                const isTgFolder = depth === 1 && file === 'tg';

                if (depth >= 1 && !isTgFolder) {
                    await fs.rmdir(curPath);
                    logger.info(`[R插件][文件清理] 删除文件夹: ${curPath}`);
                    return { files: subResult.files, folders: subResult.folders + 1 };
                }

                // 保留的文件夹，但清理了内容
                if (subResult.files > 0 || subResult.folders > 0) {
                    logger.info(`[R插件][文件清理] 清理文件夹内容: ${curPath} (保留文件夹)`);
                }
                return subResult;
            } else {
                await fs.unlink(curPath);
                logger.info(`[R插件][文件清理] 删除文件: ${curPath}`);
                return { files: 1, folders: 0 };
            }
        });

        const results = await Promise.allSettled(actions);
        results.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                deletedFiles += result.value.files || 0;
                deletedFolders += result.value.folders || 0;
            }
        });

        // 只在根目录调用时输出汇总日志
        if (depth === 0) {
            logger.info(`[R插件][文件清理] 汇总：删除了 ${deletedFiles} 个文件，${deletedFolders} 个文件夹`);
        }

        return { files: deletedFiles, folders: deletedFolders };
    } catch (error) {
        handleError(error);
        return { files: 0, folders: 0 };
    }
}

/**
 * 读取当前文件夹的所有文件和文件夹
 * @param {string} dirPath - 路径
 * @returns {Promise<string[]>} 返回一个包含文件名的数组
 */
export async function readCurrentDir(dirPath) {
    try {
        return await fs.readdir(dirPath);
    } catch (err) {
        handleError(err);
    }
}

/**
 * 获取文件夹中的图片和视频文件
 * @param {string} folderPath - 要检测的文件夹路径
 * @returns {Promise<Object>} 包含图片和视频文件名的对象
 */
export async function getMediaFilesAndOthers(folderPath) {
    try {
        const files = await fs.readdir(folderPath);
        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
        const videoExtensions = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm'];

        const images = [];
        const videos = [];
        const others = [];

        files.forEach(file => {
            const ext = path.extname(file).toLowerCase();
            if (imageExtensions.includes(ext)) {
                images.push(file);
            } else if (videoExtensions.includes(ext)) {
                videos.push(file);
            } else {
                others.push(file);
            }
        });

        return { images, videos, others };
    } catch (err) {
        handleError(err);
    }
}

/**
 * 递归查找目录中的第一个mp4文件
 * 用于处理BBDown下载合集视频时创建子文件夹的情况
 * @param {string} dirPath - 要搜索的目录路径
 * @returns {Promise<string|null>} 找到的mp4文件完整路径，未找到返回null
 */
export async function findFirstMp4File(dirPath) {
    try {
        const entries = await fs.readdir(dirPath, { withFileTypes: true });

        // 先检查当前目录的mp4文件
        for (const entry of entries) {
            if (entry.isFile() && entry.name.toLowerCase().endsWith('.mp4')) {
                return path.join(dirPath, entry.name);
            }
        }

        // 如果当前目录没有mp4，递归搜索子目录
        for (const entry of entries) {
            if (entry.isDirectory()) {
                const subDirPath = path.join(dirPath, entry.name);
                const found = await findFirstMp4File(subDirPath);
                if (found) {
                    return found;
                }
            }
        }

        return null;
    } catch (err) {
        logger.error(`[R插件][文件工具] 查找mp4文件失败: ${err.message}`);
        return null;
    }
}
