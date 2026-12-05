import fetch from "node-fetch";
import { Readable } from "node:stream";

/**
 * 基于 node-fetch 的轻量 HTTP 客户端
 * 兼容插件现有调用方式：get/post/head/create/直接传 config、params、headers、
 * timeout、responseType、validateStatus、transformResponse、maxRedirects、代理
 */

function isPlainObject(value) {
    if (value === null || typeof value !== "object") return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

function isBinaryBody(value) {
    return Buffer.isBuffer(value)
        || value instanceof ArrayBuffer
        || ArrayBuffer.isView(value)
        || (typeof ReadableStream !== "undefined" && value instanceof ReadableStream)
        || (value && typeof value.pipe === "function");
}

function buildUrl(url, config) {
    let target = String(url || "");
    const isAbsolute = /^[a-z][a-z\d+\-.]*:\/\//i.test(target);
    if (!isAbsolute && config.baseURL) {
        target = new URL(target, config.baseURL).toString();
    }
    if (config.params) {
        const parsed = new URL(target);
        for (const [key, value] of Object.entries(config.params)) {
            if (value === undefined || value === null) continue;
            if (Array.isArray(value)) {
                for (const item of value) parsed.searchParams.append(key, String(item));
            } else {
                parsed.searchParams.set(key, String(value));
            }
        }
        target = parsed.toString();
    }
    return target;
}

function normalizeHeaders(source = {}) {
    const headers = new Headers();
    const entries = source instanceof Headers ? source : Object.entries(source || {});
    for (const [key, value] of entries) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
            for (const item of value) headers.append(key, String(item));
        } else {
            headers.set(key, String(value));
        }
    }
    return headers;
}

function collectHeaders(response) {
    const headers = {};
    if (typeof response.headers.raw === "function") {
        for (const [key, value] of Object.entries(response.headers.raw())) {
            const name = key.toLowerCase();
            if (name === "set-cookie") headers[name] = Array.isArray(value) ? value : [value];
            else headers[name] = Array.isArray(value) && value.length === 1 ? value[0] : value;
        }
        return headers;
    }
    for (const [key, value] of response.headers) headers[key.toLowerCase()] = value;
    const setCookie = typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : response.headers.get("set-cookie");
    if (setCookie) headers["set-cookie"] = Array.isArray(setCookie) ? setCookie : [setCookie];
    return headers;
}

function applyTransform(data, config) {
    const transforms = config.transformResponse;
    if (!transforms) return data;
    const list = Array.isArray(transforms) ? transforms : [transforms];
    return list.reduce((value, fn) => (typeof fn === "function" ? fn(value) : value), data);
}

async function parseResponseData(response, config) {
    const type = config.responseType || "";
    if (type === "stream") {
        if (!response.body) return null;
        return typeof response.body.getReader === "function" ? Readable.fromWeb(response.body) : response.body;
    }
    if (type === "arraybuffer") {
        if (typeof response.arrayBuffer === "function") return Buffer.from(await response.arrayBuffer());
        return response.buffer();
    }

    const text = await response.text();
    if (type === "text" || config.transformResponse) {
        return applyTransform(text, config);
    }
    try {
        return text ? JSON.parse(text) : text;
    } catch {
        return text;
    }
}

function buildSignal(config) {
    const signals = [];
    if (config.signal) signals.push(config.signal);
    if (config.timeout) signals.push(AbortSignal.timeout(config.timeout));
    if (signals.length === 0) return undefined;
    if (signals.length === 1) return signals[0];
    return AbortSignal.any(signals);
}

const proxyAgents = new Map();

async function buildDispatcher(config) {
    const agent = config.httpsAgent || config.httpAgent;
    if (!agent) return undefined;

    let proxyUrl = config.proxy;
    if (!proxyUrl && agent.proxy) {
        proxyUrl = typeof agent.proxy === "string"
            ? agent.proxy
            : agent.proxy.href || (agent.proxy.host ? `http://${agent.proxy.host}:${agent.proxy.port}` : "");
    }
    if (!proxyUrl) return undefined;
    if (proxyAgents.has(proxyUrl)) return proxyAgents.get(proxyUrl);

    const { ProxyAgent } = await import("undici");
    const dispatcher = new ProxyAgent(proxyUrl);
    proxyAgents.set(proxyUrl, dispatcher);
    return dispatcher;
}

function createResponse(response, config, url) {
    const headers = collectHeaders(response);
    return {
        data: undefined,
        status: response.status,
        statusText: response.statusText,
        headers,
        config: { ...config, method: config.method, url },
        url: response.url || url,
        request: { res: { responseUrl: response.url || url } },
    };
}

function createHttpError(message, config, response) {
    const error = new Error(message);
    error.config = config;
    if (response) error.response = response;
    return error;
}

function validateStatus(status, config) {
    if (typeof config.validateStatus === "function") return config.validateStatus(status);
    return status >= 200 && status < 300;
}

async function request(method, url, data, config = {}) {
    const target = buildUrl(url, config);
    const headers = normalizeHeaders(config.headers);
    let body = data;

    if (method !== "GET" && method !== "HEAD" && data !== undefined && data !== null) {
        if (isPlainObject(data) || Array.isArray(data)) {
            body = JSON.stringify(data);
            if (!headers.has("content-type")) headers.set("content-type", "application/json");
        } else if (!isBinaryBody(data) && !(data instanceof URLSearchParams)
            && !(typeof FormData !== "undefined" && data instanceof FormData)
            && typeof data !== "string") {
            body = JSON.stringify(data);
            if (!headers.has("content-type")) headers.set("content-type", "application/json");
        }
    } else {
        body = undefined;
    }

    const requestConfig = { ...config, method, url: target };
    const init = {
        method,
        headers,
        body,
        redirect: config.maxRedirects === 0 || config.redirect === "manual" ? "manual" : "follow",
        signal: buildSignal(config),
    };
    const dispatcher = await buildDispatcher(config);
    if (dispatcher) init.dispatcher = dispatcher;

    let response;
    try {
        response = await fetch(target, init);
    } catch (error) {
        if (!error.code && error.cause?.code) error.code = error.cause.code;
        throw error;
    }

    const result = createResponse(response, requestConfig, target);
    if (!validateStatus(response.status, config)) {
        result.data = config.responseType === "stream" ? null : await parseResponseData(response, config);
        throw createHttpError(`Request failed with status code ${response.status}`, requestConfig, result);
    }
    result.data = await parseResponseData(response, config);
    return result;
}

function mergeConfig(defaults = {}, config = {}) {
    return {
        ...defaults,
        ...config,
        headers: { ...(defaults.headers || {}), ...(config.headers || {}) },
    };
}

function http(config = {}) {
    return request(String(config.method || "GET").toUpperCase(), config.url, config.data, config);
}

http.get = (url, config) => request("GET", url, undefined, config);
http.post = (url, data, config) => request("POST", url, data, config);
http.head = (url, config) => request("HEAD", url, undefined, config);
http.request = config => http(config);
http.create = (defaults = {}) => {
    return {
        get: (url, config) => request("GET", url, undefined, mergeConfig(defaults, config)),
        post: (url, data, config) => request("POST", url, data, mergeConfig(defaults, config)),
        head: (url, config) => request("HEAD", url, undefined, mergeConfig(defaults, config)),
        defaults,
    };
};
http.isCancel = error => {
    return error?.name === "AbortError"
        || error?.code === "ABORT_ERR"
        || /cancel/i.test(error?.message || "");
};

export default http;
export { http };
