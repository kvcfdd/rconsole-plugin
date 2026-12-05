import config from "../model/config.js"
import { MUSIC_AGGREGATE_API, MUSIC_GD_API } from "../constants/tools.js"
import http from "./http.js"

const AGGREGATE_TIMEOUT = 8000
const GD_TIMEOUT = 10000
const GD_PAGE_SIZE = 3

const AGGREGATE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36",
  Accept: "application/json, text/javascript, */*; q=0.01",
  "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
  "X-Requested-With": "XMLHttpRequest",
  Origin: "https://music.txqq.pro",
  Referer: "https://music.txqq.pro/",
}

/** 音源显示名 */
const SOURCE_NAMES = {
  qq: "QQ音乐",
  netease: "网易云",
  kugou: "酷狗",
  kuwo: "酷我",
  migu: "咪咕",
  baidu: "百度",
  "1ting": "一听",
  lizhi: "荔枝",
  qingting: "蜻蜓",
  ximalaya: "喜马拉雅",
  "5singyc": "5sing原创",
  "5singfc": "5sing翻唱",
  kg: "全民K歌",
}

/**
 * 请求聚合接口并返回歌曲列表
 * @param {string} input 搜索内容，歌曲名
 * @param {string} source 音源
 * @returns {Promise<object[]>}
 */
async function requestAggregate(input, source) {
  const body = new URLSearchParams({
    input,
    filter: "name",
    type: source,
    page: "1",
  })
  const response = await http.post(MUSIC_AGGREGATE_API, body, {
    headers: AGGREGATE_HEADERS,
    timeout: AGGREGATE_TIMEOUT,
    validateStatus: () => true,
  })
  if (response.status >= 400) {
    throw new Error(`HTTP ${response.status}`)
  }
  return Array.isArray(response.data?.data) ? response.data.data : []
}

/**
 * 把聚合结果转成统一歌曲结构
 * @param {object} hit 聚合接口返回的单条结果
 * @param {string} source 请求音源
 * @returns {object}
 */
function normalizeAggregateSong(hit, source) {
  const hitSource = hit.type || source
  return {
    audio: hit.url,
    title: hit.title || "",
    artist: hit.author || "",
    cover: hit.pic || "",
    source: hitSource,
    sourceName: SOURCE_NAMES[hitSource] || hitSource,
  }
}

/**
 * 按歌曲名搜索，返回第一条带音频地址的歌曲
 * @param {string} keyword 搜索关键词
 * @param {string} source 音源
 * @returns {Promise<object|null>}
 */
async function searchSource(keyword, source) {
  const songs = await requestAggregate(keyword, source)
  const hit = songs.find(song => song.url)
  return hit ? normalizeAggregateSong(hit, source) : null
}

/**
 * 从 GD 音乐台按平台 ID 取音频直链
 * @param {string} source 音源
 * @param {string} id 平台歌曲 ID
 * @returns {Promise<string>}
 */
async function requestGdUrl(source, id) {
  const response = await http.get(MUSIC_GD_API, {
    params: { types: "url", source, id, br: 320 },
    headers: { "User-Agent": AGGREGATE_HEADERS["User-Agent"] },
    timeout: GD_TIMEOUT,
    validateStatus: () => true,
  })
  return response.status < 400 ? response.data?.url || "" : ""
}

/**
 * GD 音乐台按歌曲名搜索并取流，目前只开放网易云音源
 * @param {string} keyword 搜索关键词
 * @param {string} source 音源
 * @returns {Promise<object|null>}
 */
async function searchGdStudio(keyword, source) {
  const searchResponse = await http.get(MUSIC_GD_API, {
    params: { types: "search", source, name: keyword, count: GD_PAGE_SIZE, pages: 1 },
    headers: { "User-Agent": AGGREGATE_HEADERS["User-Agent"] },
    timeout: GD_TIMEOUT,
    validateStatus: () => true,
  })
  if (searchResponse.status >= 400 || !Array.isArray(searchResponse.data)) return null

  for (const song of searchResponse.data.slice(0, GD_PAGE_SIZE)) {
    if (!song?.id) continue
    const audio = await requestGdUrl(source, song.id)
    if (!audio) continue
    return {
      audio,
      title: song.name || "",
      artist: Array.isArray(song.artist) ? song.artist.join(" / ") : String(song.artist || ""),
      cover: "",
      source,
      sourceName: SOURCE_NAMES[source] || source,
    }
  }
  return null
}

/**
 * 网易云按 songId 精确取流，ID 不可用时返回 null
 * @param {string} id 网易云歌曲 ID
 * @returns {Promise<object|null>}
 */
export async function getNeteaseMusicById(id) {
  if (!id) return null
  if (config.getConfig("tools").musicAggregateEnabled === false) return null

  try {
    const audio = await requestGdUrl("netease", id)
    if (!audio) return null
    return { audio, title: "", artist: "", cover: "", source: "netease", sourceName: SOURCE_NAMES.netease }
  } catch (err) {
    logger.debug(`[R插件][音乐聚合] 网易云按 ID 取流失败：${err.message}`)
    return null
  }
}

/**
 * 通过内置聚合接口按顺序搜索音源
 * 只搜索传入的音源，由调用方决定当前平台与兜底顺序
 * @param {string} keyword 搜索关键词
 * @param {string[]} sources 音源列表，靠前的优先
 * @returns {Promise<object|null>} 带 audio 的歌曲信息
 */
export async function searchAggregateMusic(keyword, sources = ["qq"]) {
  if (!keyword) return null
  if (config.getConfig("tools").musicAggregateEnabled === false) return null

  for (const source of [...new Set(sources.filter(Boolean))]) {
    try {
      const hit = await searchSource(keyword, source)
      if (hit) return hit
    } catch (err) {
      logger.debug(`[R插件][音乐聚合] ${source} 搜索失败：${err.message}`)
    }
    // 聚合接口的网易云上游不可用，改用 GD 音乐台
    if (source === "netease") {
      try {
        const hit = await searchGdStudio(keyword, source)
        if (hit) return hit
      } catch (err) {
        logger.debug(`[R插件][音乐聚合] GD 音源搜索失败：${err.message}`)
      }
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
