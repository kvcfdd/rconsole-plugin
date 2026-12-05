import config from "../model/config.js"

const FALLBACK_SOURCES = ["qq"]
const AGGREGATE_TIMEOUT = 8000

let apiPromise

/**
 * 动态加载 music-plugin 的聚合搜索接口
 * music-plugin 未安装或加载失败时返回 null
 */
async function loadMusicPluginApi() {
    if (!apiPromise) {
        apiPromise = import("../../music-plugin/model/api.js").catch(err => {
            logger.debug(`[R插件][音乐聚合] 未加载 music-plugin：${err.message}`)
            return null
        })
    }
    return apiPromise
}

/**
 * 通过 music-plugin 的 music.txqq.pro 聚合接口搜索可用音源
 * @param {string} keyword 搜索关键词
 * @param {string} preferredSource 首选音源
 * @returns {Promise<object|null>} 带 audio 的歌曲信息
 */
export async function searchAggregateMusic(keyword, preferredSource = "qq") {
    if (!keyword) return null
    const toolsConfig = config.getConfig("tools")
    if (toolsConfig.musicAggregateEnabled === false) return null

    const api = await loadMusicPluginApi()
    if (!api) return null

    const configuredSource = toolsConfig.musicAggregateSource || "qq"
    const sources = [...new Set([preferredSource, configuredSource, ...FALLBACK_SOURCES].filter(Boolean))]
    for (const source of sources) {
        try {
            const songs = await api.searchSongs(keyword, source, 3, AbortSignal.timeout(AGGREGATE_TIMEOUT))
            const hit = songs.find(song => song.audio)
            if (hit) return { ...hit, sourceName: api.SOURCE_NAMES?.[hit.source] || hit.source }
        } catch (err) {
            logger.debug(`[R插件][音乐聚合] ${source} 搜索失败：${err.message}`)
        }
    }
    return null
}

/**
 * 从音频 URL 推断扩展名
 * @param {string} url
 * @returns {string}
 */
export function getAudioTypeFromUrl(url) {
    try {
        const match = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)
        return match ? match[1].toLowerCase() : "mp3"
    } catch {
        return "mp3"
    }
}
