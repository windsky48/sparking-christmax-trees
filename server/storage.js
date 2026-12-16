// 本地模拟器共享同一进程。线上多实例需要使用共享的持久存储。
export function memoryStore(now = Date.now) {
  const trees = new Map(),
    messages = new Map(),
    recent = new Map()
  let loginAttempts = []
  return {
    putTree(tree) {
      trees.set(tree.id, tree)
    },
    getTree(id) {
      return trees.get(id)
    },
    renameTree(id, name) {
      const tree = trees.get(id)
      if (!tree) return false
      trees.set(id, { ...tree, treeConfig: { ...tree.treeConfig, name } })
      return true
    },
    getTreeId(id) {
      return messages.get(id)?.treeId
    },
    list(treeId, status) {
      return [...messages.values()].filter((m) => m.treeId === treeId && m.status === status)
    },
    listTrees(cursor = '0') {
      const offset = Number(cursor)
      const all = [...trees.values()]
      const end = offset + 20
      return { trees: all.slice(offset, end), cursor: end < all.length ? String(end) : '0' }
    },
    submit(m) {
      if (!trees.has(m.treeId)) return null
      const time = now(),
        times = (recent.get(m.treeId) || []).filter((t) => time - t < 60000)
      if (times.length >= 5) return false
      recent.set(m.treeId, [...times, time])
      messages.set(m.id, m)
      return true
    },
    review(treeId, id, status) {
      const m = messages.get(id)
      if (!trees.has(treeId) || m?.treeId !== treeId || m.status !== 'pending') return false
      messages.set(id, { ...m, status })
      return true
    },
    deleteMessage(treeId, id) {
      if (messages.get(id)?.treeId !== treeId) return false
      return messages.delete(id)
    },
    deleteTree(id) {
      if (!trees.delete(id)) return false
      for (const [mid, m] of messages) if (m.treeId === id) messages.delete(mid)
      recent.delete(id)
      return true
    },
    allowAdminLogin() {
      const time = now()
      loginAttempts = loginAttempts.filter((t) => time - t < 60000)
      if (loginAttempts.length >= 10) return false
      loginAttempts.push(time)
      return true
    },
  }
}
const local = (globalThis[Symbol.for('winter.tree.store')] ??= memoryStore())

// Lua 保证树的存在性检查、限流和写入不可分割，删除不会留下并发写入的孤立留言。
const insertScript = `
if redis.call('EXISTS',KEYS[4])==0 then return -1 end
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
const deleteMessageScript = `
if redis.call('GET',KEYS[4])~=ARGV[2] then return 0 end
local count=0
for i=1,3 do count=count+redis.call('HDEL',KEYS[i],ARGV[1]) end
redis.call('DEL',KEYS[4])
return count`
const deleteTreeScript = `
if redis.call('EXISTS',KEYS[1])==0 then return 0 end
for i=2,4 do
  local ids=redis.call('HKEYS',KEYS[i])
  for _,id in ipairs(ids) do redis.call('DEL',ARGV[1]..id) end
end
redis.call('DEL',unpack(KEYS))
return 1`
const renameScript = `
local raw=redis.call('GET',KEYS[1])
if not raw then return 0 end
if raw~=ARGV[1] then return -1 end
redis.call('SET',KEYS[1],ARGV[2])
return 1`
const loginScript = `
local count=redis.call('INCR',KEYS[1])
if count==1 then redis.call('PEXPIRE',KEYS[1],60000) end
return count<=10 and 1 or 0`
export function redisStore(run) {
  const tree = (id) => `xmas:tree:${id}`,
    index = (id) => `xmas:message:${id}`
  return {
    putTree: (t) => run('SET', tree(t.id), JSON.stringify(t)),
    getTree: async (id) => JSON.parse(await run('GET', tree(id))),
    renameTree: async (id, name) => {
      // 比较原记录后再写入，避免恢复已删除的树，并保留 JSON 空数组等配置格式。
      for (let attempt = 0; attempt < 3; attempt++) {
        const raw = await run('GET', tree(id))
        if (!raw) return false
        const current = JSON.parse(raw)
        const updated = { ...current, treeConfig: { ...current.treeConfig, name } }
        const saved = await run('EVAL', renameScript, 1, tree(id), raw, JSON.stringify(updated))
        if (saved !== -1) return saved === 1
      }
      throw new Error('树的信息正在更新，请重试')
    },
    getTreeId: (id) => run('GET', index(id)),
    list: async (id, status) =>
      (await run('HVALS', `${tree(id)}:${status}`)).map((v) => JSON.parse(v)),
    listTrees: async (cursor = '0') => {
      // SCAN 兼容已有数据，无需为历史树补建索引。游标可能返回空页。
      const [next, keys] = await run('SCAN', cursor, 'MATCH', 'xmas:tree:*', 'COUNT', 40)
      const ids = keys.filter((key) => /^xmas:tree:[^:]+$/.test(key))
      const values = ids.length ? await run('MGET', ...ids) : []
      return { cursor: String(next), trees: values.filter(Boolean).map((v) => JSON.parse(v)) }
    },
    submit: async (m) => {
      const value = await run(
        'EVAL', insertScript, 4,
        `${tree(m.treeId)}:recent`, `${tree(m.treeId)}:pending`, index(m.id), tree(m.treeId),
        m.id, JSON.stringify(m), m.treeId,
      )
      return value === -1 ? null : value === 1
    },
    review: async (treeId, id, status) =>
      1 ===
      (await run(
        'EVAL', reviewScript, 2,
        `${tree(treeId)}:pending`, `${tree(treeId)}:${status}`, id, status,
      )),
    deleteMessage: async (treeId, id) =>
      0 < (await run(
        'EVAL', deleteMessageScript, 4,
        `${tree(treeId)}:pending`, `${tree(treeId)}:approved`, `${tree(treeId)}:rejected`,
        index(id), id, treeId,
      )),
    deleteTree: async (id) =>
      1 === (await run(
        'EVAL', deleteTreeScript, 5, tree(id), `${tree(id)}:pending`,
        `${tree(id)}:approved`, `${tree(id)}:rejected`, `${tree(id)}:recent`, 'xmas:message:',
      )),
    allowAdminLogin: async () =>
      1 === (await run('EVAL', loginScript, 1, 'xmas:admin:login-attempts')),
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
