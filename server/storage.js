// 本地模拟器共享同一进程。线上多实例需要使用共享的持久存储。
export function memoryStore(now = Date.now) {
  const trees = new Map(),
    messages = new Map(),
    recent = new Map()
  return {
    putTree(tree) {
      trees.set(tree.id, tree)
    },
    getTree(id) {
      return trees.get(id)
    },
    getTreeId(id) {
      return messages.get(id)?.treeId
    },
    list(treeId, status) {
      return [...messages.values()].filter((m) => m.treeId === treeId && m.status === status)
    },
    submit(m) {
      const time = now(),
        times = (recent.get(m.treeId) || []).filter((t) => time - t < 60000)
      if (times.length >= 5) return false
      recent.set(m.treeId, [...times, time])
      messages.set(m.id, m)
      return true
    },
    review(treeId, id, status) {
      const m = messages.get(id)
      if (m?.treeId !== treeId || m.status !== 'pending') return false
      messages.set(id, { ...m, status })
      return true
    },
  }
}
const local = (globalThis[Symbol.for('winter.tree.store')] ??= memoryStore())

// 按树分桶。Lua 把滚动窗口与写入组成一个原子操作，审核也只允许迁移一次。
const insertScript = `
local t=redis.call('TIME')
local ms=t[1]*1000+math.floor(t[2]/1000)
redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',ms-60000)
if redis.call('ZCARD',KEYS[1])>=5 then return 0 end
redis.call('ZADD',KEYS[1],ms,ARGV[1])
redis.call('PEXPIRE',KEYS[1],60000)
redis.call('HSET',KEYS[2],ARGV[1],ARGV[2])
redis.call('SET',KEYS[3],ARGV[3])
return 1`
const reviewScript = `
local raw=redis.call('HGET',KEYS[1],ARGV[1])
if not raw then return 0 end
local m=cjson.decode(raw)
m.status=ARGV[2]
redis.call('HSET',KEYS[2],ARGV[1],cjson.encode(m))
redis.call('HDEL',KEYS[1],ARGV[1])
return 1`
export function redisStore(run) {
  const tree = (id) => `xmas:tree:${id}`,
    index = (id) => `xmas:message:${id}`
  return {
    putTree: (t) => run('SET', tree(t.id), JSON.stringify(t)),
    getTree: async (id) => JSON.parse(await run('GET', tree(id))),
    getTreeId: (id) => run('GET', index(id)),
    list: async (id, status) =>
      (await run('HVALS', `${tree(id)}:${status}`)).map((v) => JSON.parse(v)),
    submit: async (m) =>
      1 ===
      (await run(
        'EVAL',
        insertScript,
        3,
        `${tree(m.treeId)}:recent`,
        `${tree(m.treeId)}:pending`,
        index(m.id),
        m.id,
        JSON.stringify(m),
        m.treeId,
      )),
    review: async (treeId, id, status) =>
      1 ===
      (await run(
        'EVAL',
        reviewScript,
        2,
        `${tree(treeId)}:pending`,
        `${tree(treeId)}:${status}`,
        id,
        status,
      )),
  }
}
export function storage(env = {}) {
  const get = (k) => env[k] ?? process.env[k]
  const url = get('UPSTASH_REDIS_REST_URL'),
    token = get('UPSTASH_REDIS_REST_TOKEN')
  const driver = get('STORAGE_DRIVER') || (url || token ? 'upstash' : 'memory')
  if (driver === 'memory') return local
  if (driver !== 'upstash' || !url?.startsWith('https://') || !token)
    throw new Error('存储配置不完整')
  return redisStore(async (...command) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) throw new Error('存储暂不可用')
    const data = await res.json()
    if (data.error || !Object.hasOwn(data, 'result')) throw new Error('存储操作失败')
    return data.result
  })
}
