// 宿主 Redis 兼容层只保证 get/set，缓存读写只用这两个命令，不要使用 exists
/**
 * 获取某个key的值
 * @param key
 * @returns {Promise<Object>}
 */
export async function redisGetKey(key) {
    const value = await redis.get(key);
    if (value === null) return null;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
}

/**
 * 为某个key设置值，value必须是个键值对
 * @param key
 * @param value
 * @returns {Promise<*>}
 */
export async function redisSetKey(key, value = {}) {
    return redis.set(
        key,
        JSON.stringify(value),
    );
}

/**
 * 判断是否存在这个key然后再取值，如果没有就返回null
 * @param key
 * @returns {Promise<Object|Array>}
 */
export async function redisExistAndGetKey(key) {
    return redisGetKey(key);
}
