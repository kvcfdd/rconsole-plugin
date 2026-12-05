/**
 * 用于腾讯交互式翻译的常量控制
 *
 * @type {{英: string, 俄: string, 日: string, 韩: string, 中: string}}
 */
export const tencentTransMap = { 中: "zh", 日: "ja", 韩: "ko", 英: "en", 俄: "ru" };
/**
 * 以下为抖音/TikTok类型代码
 *
 * @type {{"0": string, "55": string, "2": string, "68": string, "58": string, "4": string, "61": string, "51": string, "150": string}}
 */
export const douyinTypeMap = {
    2: "image",
    4: "video",
    68: "image",
    0: "video",
    51: "video",
    55: "video",
    58: "video",
    61: "video",
    109: "video",
    150: "image",
    163: "article",
};

/**
 * 抖音口令正则表缓存
 * @type {string}
 */
export const REDIS_YUNZAI_DOUYIN_COMMAND_PATTERNS_CACHE = "Yz:rconsole:tools:douyin:command-patterns-cache";

/**
 * 固定值 1w，目前用于哔哩哔哩的数值渲染
 * @type {number}
 */
export const TEN_THOUSAND = 10000;

/**
 * 公共的 User-Agent
 * @type {string}
 */
export const COMMON_USER_AGENT = "Mozilla/5.0 (Linux; Android 5.0; SM-G900P Build/LRX21T) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.25 Mobile Safari/537.36";

/**
 * 无水印的头请求
 * @type {{cookie: string, "User-Agent": string, accept: string}}
 */
export const XHS_NO_WATERMARK_HEADER = {
    'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
    'cookie': '',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/55.0.2883.87 UBrowser/6.2.4098.3 Safari/537.36',
}

/**
 * 分割线
 * @type {string}
 */
export const DIVIDING_LINE = "\n━━━{}━━━"

/**
 * 抖音评论表情缓存
 * @type {string}
 */
export const REDIS_YUNZAI_DOUYIN_EMOJI_CACHE = "Yz:rconsole:tools:douyin:emoji-cache";

export const TWITTER_BEARER_TOKEN = "";

/**
 * 哔哩哔哩简介默认长度限制
 * @type {number}
 */
export const BILI_DEFAULT_INTRO_LEN_LIMIT = 50;

/**
 * 小红书描述默认长度限制
 * @type {number}
 */
export const XHS_DESC_LEN_LIMIT = 78;

/**
 * 抖音长图文单段文本上限
 * @type {number}
 */
export const DOUYIN_ARTICLE_CHUNK_SIZE = 3000;

/**
 * 帮助文档提示
 * @type {string}
 */
export const HELP_DOC = "\n文档：https://zhiyu1998.github.io/rconsole-plugin/"

const BILI_CDN_TEMPLATE = "upos-sz-mirror{}.bilivideo.com";
export const BILI_CDN_SELECT_LIST = Object.freeze([
    { label: '不使用', value: 0, sign: '' },
    { label: '腾讯CDN【推荐】', value: 1, sign: BILI_CDN_TEMPLATE.replace('{}', 'cos') },
    { label: '百度CDN', value: 2, sign: BILI_CDN_TEMPLATE.replace('{}', 'bd') },
    { label: '华为CDN', value: 3, sign: BILI_CDN_TEMPLATE.replace('{}', 'hw') },
    { label: '阿卡迈（海外）', value: 4, sign: BILI_CDN_TEMPLATE.replace('{}', 'akamai') },
    { label: 'HK-CDN', value: 5, sign: BILI_CDN_TEMPLATE.replace('{}', 'aliov') },
    { label: '08ccdn', value: 6, sign: BILI_CDN_TEMPLATE.replace('{}', '08c') }
]);

export const BILI_DOWNLOAD_METHOD = Object.freeze([
    { label: '稳定（原生）', value: 0 },
    { label: '性能（Aria2）', value: 1 },
    { label: '轻量（axel/wget）', value: 2 }
]);

export const BILI_RESOLUTION_LIST = Object.freeze([
    { label: '8K 超高清', value: 0, qn: 127 },
    { label: '杜比视界', value: 1, qn: 126 },
    { label: 'HDR 真彩', value: 2, qn: 125 },
    { label: '4K 超清', value: 3, qn: 120 },
    { label: '1080P60 高帧率', value: 4, qn: 116 },
    { label: '1080P+ 高码率', value: 5, qn: 112 },
    { label: '1080P 高清', value: 6, qn: 80 },
    { label: '720P60 高帧率', value: 7, qn: 74 },
    { label: '720P 高清', value: 8, qn: 64 },
    { label: '480P 清晰', value: 9, qn: 32 },
    { label: '360P 流畅', value: 10, qn: 16 },
]);

/**
 * 针对 Aria2 和 Alex 的下载检测文件时间
 * @type {number}
 */
export const DOWNLOAD_WAIT_DETECT_FILE_TIME = 3000;

/**
 * 短链接接口
 * @type {string}
 */
export const SHORT_LINKS = "https://smolurl.com/api/links";
