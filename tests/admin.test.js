import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults } from '../shared/treeConfig.js'
import { memoryStore, redisStore } from '../server/storage.js'
import { issueAdminToken, authenticateAdmin } from '../server/siteAdmin.js'
import * as handlers from '../server/handlers.js'

const env = { STORAGE_DRIVER: 'memory', ADMIN_USERNAME: 'test-admin', ADMIN_PASSWORD: 'test-admin-password' }
async function call(fn, id, body, status = 200, overrides = env) {
  const response = await fn({ request: new Request('http://localhost/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), params: { id }, env: overrides })
  const value = await response.json()
  assert.equal(response.status, status, JSON.stringify(value))
  return value
}
const plant = async (password) => (await call(handlers.create, null,
  { treeConfig: defaults, password }, 201)).treeId
const submit = (id, content) => call(handlers.submit, id, { content, ornamentType: 'star' }, 201)

test('树主人可删除三种状态留言，其他树密码和错误密码不能删除', async () => {
  const id = await plant('owner-a')
  const other = await plant('owner-b')
  const a = await submit(id, '待审核留言')
  const b = await submit(id, '公开留言')
  const c = await submit(id, '拒绝留言')
  await call(handlers.review, b.id, { password: 'owner-a', status: 'approved' })
  await call(handlers.review, c.id, { password: 'owner-a', status: 'rejected' })
  await call(handlers.ownerMessages, id, { password: 'owner-b' }, 401)
  const all = await call(handlers.ownerMessages, id, { password: 'owner-a' })
  assert.equal(all.messages.length, 3)
  for (const item of [a, b, c]) {
    await call(handlers.ownerDeleteMessage, item.id, { password: 'owner-b' }, 401)
    await call(handlers.ownerDeleteMessage, item.id, { password: 'owner-a' })
    await call(handlers.ownerDeleteMessage, item.id, { password: 'owner-a' }, 404)
  }
  assert.equal((await call(handlers.ownerMessages, id, { password: 'owner-a' })).messages.length, 0)
  assert.equal((await call(handlers.ownerMessages, other, { password: 'owner-b' })).messages.length, 0)
})

test('署名在各状态管理查询中保留，旧留言仍可审核和删除', async () => {
  const password = 'author-owner'
  const id = await plant(password)
  const { token } = issueAdminToken(env, env.ADMIN_USERNAME, env.ADMIN_PASSWORD)
  for (const status of ['pending', 'approved', 'rejected']) {
    const m = await call(handlers.submit, id, { content: status, ornamentType: 'star', authorName: '  小风  ' }, 201)
    if (status !== 'pending') await call(handlers.review, m.id, { password, status })
  }
  await call(handlers.ownerMessages, id, { password: 'wrong' }, 401)
  await call(handlers.adminMessages, id, { token: 'forged' }, 401)
  for (const data of [await call(handlers.ownerMessages, id, { password }), await call(handlers.adminMessages, id, { token })]) {
    assert.equal(data.messages.length, 3)
    assert.ok(data.messages.every((m) => m.authorName === '小风'))
  }
  const db = globalThis[Symbol.for('winter.tree.store')]
  const legacy = { id: `${id}-legacy`, treeId: id, status: 'pending', content: '旧留言', ornamentType: 'star', createdAt: Date.now() }
  assert.equal(db.submit(legacy), true)
  assert.ok((await call(handlers.ownerMessages, id, { password })).messages.some((m) => m.id === legacy.id && !('authorName' in m)))
  assert.ok((await call(handlers.adminMessages, id, { token })).messages.some((m) => m.id === legacy.id && !('authorName' in m)))
  await call(handlers.review, legacy.id, { password, status: 'approved' })
  const publicResponse = await handlers.show({ request: new Request('http://localhost/'), params: { id }, env })
  assert.equal(publicResponse.status, 200)
  assert.ok((await publicResponse.json()).messages.some((m) => m.id === legacy.id && !('authorName' in m)))
  await call(handlers.ownerDeleteMessage, legacy.id, { password })
})

test('改名验证树主人密码，保留配置、凭据和留言，支持旧树及清空名称', async () => {
  const id = await plant('rename-owner')
  const before = await handlers.show({ request: new Request('http://localhost/'), params: { id }, env })
  const original = (await before.json()).treeConfig
  const m = await submit(id, '改名后保留的留言')
  await call(handlers.ownerRenameTree, id, { password: 'wrong', name: '不能修改' }, 401)
  await call(handlers.ownerRenameTree, 'missing', { password: 'rename-owner', name: '树' }, 404)
  for (const name of [null, '🌲'.repeat(41), 'a\nb'])
    await call(handlers.ownerRenameTree, id, { password: 'rename-owner', name }, 400)
  const renamed = await call(handlers.ownerRenameTree, id, { password: 'rename-owner', name: '  新名字 🎄  ' })
  assert.equal(renamed.name, '新名字 🎄')
  const response = await handlers.show({ request: new Request('http://localhost/'), params: { id }, env })
  assert.deepEqual((await response.json()).treeConfig, { ...original, name: '新名字 🎄' })
  assert.equal((await call(handlers.ownerMessages, id, { password: 'rename-owner' })).messages[0].id, m.id)
  assert.equal((await call(handlers.ownerRenameTree, id, { password: 'rename-owner', name: '  ' })).name, '')
})

test('Redis 改名在并发更新后重试且不会恢复已删除的树', async () => {
  const base = { id: 'one', treeConfig: { ...defaults, leafStrokes: [] }, passwordHash: 'unchanged' }
  let current = JSON.stringify(base)
  let conflict = true
  const db = redisStore(async (command, ...args) => {
    if (command === 'GET') return current
    assert.equal(command, 'EVAL')
    const [, count, key, expected, updated] = args
    assert.equal(count, 1)
    assert.equal(key, 'xmas:tree:one')
    if (!current) return 0
    if (conflict) { conflict = false; current = JSON.stringify({ ...base, extra: 'concurrent' }); return -1 }
    assert.equal(expected, current)
    current = updated
    return 1
  })
  assert.equal(await db.renameTree('one', '新树'), true)
  assert.deepEqual(JSON.parse(current), { ...base, extra: 'concurrent', treeConfig: { ...base.treeConfig, name: '新树' } })
  current = null
  assert.equal(await db.renameTree('one', '不应恢复'), false)
  assert.equal(current, null)
  const memory = memoryStore()
  memory.putTree(base)
  assert.equal(memory.renameTree('one', '新树'), true)
  assert.deepEqual(memory.getTree('one').treeConfig, { ...base.treeConfig, name: '新树' })
  memory.deleteTree('one')
  assert.equal(memory.renameTree('one', '不应恢复'), false)
})

test('网站管理员鉴权、全状态留言查看、任意删评和整树级联删除', async () => {
  await call(handlers.adminLogin, null, { username: env.ADMIN_USERNAME, password: 'wrong' }, 401)
  await call(handlers.adminTrees, null, {}, 401)
  await call(handlers.adminTrees, null, { token: 'forged' }, 401)
  const session = await call(handlers.adminLogin, null, {
    username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD,
  })
  const id = await plant('owner-c')
  const other = await plant('owner-d')
  const a = await submit(id, '待审核')
  const b = await submit(id, '公开')
  const c = await submit(id, '拒绝')
  await call(handlers.review, b.id, { password: 'owner-c', status: 'approved' })
  await call(handlers.review, c.id, { password: 'owner-c', status: 'rejected' })
  const token = session.token
  for (const [fn, mid] of [[handlers.adminMessages, id], [handlers.adminDeleteTree, id],
    [handlers.adminDeleteMessage, a.id]]) await call(fn, mid, {}, 401)
  const page = await call(handlers.adminTrees, null, { token })
  assert.ok(page.trees.some((tree) => tree.id === id))
  assert.ok(page.trees.every((tree) => !('passwordHash' in tree) && !('treeConfig' in tree)))
  await call(handlers.adminTrees, null, { token, cursor: '-1' }, 400)
  assert.equal((await call(handlers.adminMessages, id, { token })).messages.length, 3)
  await call(handlers.adminDeleteMessage, a.id, { token })
  await call(handlers.adminDeleteMessage, a.id, { token }, 404)
  await call(handlers.adminDeleteTree, id, { token })
  await call(handlers.adminDeleteTree, id, { token }, 404)
  await call(handlers.adminMessages, id, { token }, 404)
  await call(handlers.ownerDeleteMessage, b.id, { password: 'owner-c' }, 404)
  await call(handlers.ownerDeleteMessage, c.id, { password: 'owner-c' }, 404)
  await call(handlers.submit, id, { content: '不存在的树', ornamentType: 'star' }, 404)
  assert.equal((await call(handlers.ownerMessages, other, { password: 'owner-d' })).messages.length, 0)
})

test('管理员配置缺失、令牌篡改、到期和密码轮换均拒绝', async () => {
  const now = Date.now()
  const { token } = issueAdminToken(env, env.ADMIN_USERNAME, env.ADMIN_PASSWORD, now)
  authenticateAdmin(env, token, now + 1)
  for (const forged of ['x', token + '.x', 'x.' + token.split('.')[1],
    token.slice(0, -2) + 'aa']) assert.throws(() => authenticateAdmin(env, forged, now), { status: 401 })
  assert.throws(() => authenticateAdmin(env, token, now + 3600000), { status: 401 })
  assert.throws(() => authenticateAdmin({ ...env, ADMIN_PASSWORD: 'changed' }, token, now), { status: 401 })
  assert.throws(() => issueAdminToken({ ADMIN_USERNAME: '', ADMIN_PASSWORD: '' }, 'a', 'b'), { status: 503 })
  await call(handlers.adminTrees, null, { token }, 503, { ...env, ADMIN_USERNAME: '' })
})

test('内存删除清理所有状态和索引，删除后不能写入，分页覆盖旧树', () => {
  const db = memoryStore()
  for (let i = 0; i < 25; i++) db.putTree({ id: `tree-${i}` })
  const first = db.listTrees()
  assert.equal(first.trees.length, 20)
  assert.equal(db.listTrees(first.cursor).trees.length, 5)
  for (const status of ['pending', 'approved', 'rejected']) {
    const id = `m-${status}`
    db.submit({ treeId: 'tree-0', id, status: 'pending' })
    if (status !== 'pending') db.review('tree-0', id, status)
  }
  assert.equal(db.deleteMessage('tree-1', 'm-approved'), false)
  assert.equal(db.deleteTree('tree-0'), true)
  for (const status of ['pending', 'approved', 'rejected']) {
    assert.equal(db.list('tree-0', status).length, 0)
    assert.equal(db.getTreeId(`m-${status}`), undefined)
  }
  assert.equal(db.submit({ treeId: 'tree-0', id: 'late' }), null)
  assert.equal(db.getTreeId('late'), undefined)
})

test('管理员登录限流在一分钟后恢复', () => {
  let now = 0
  const db = memoryStore(() => now)
  for (let i = 0; i < 10; i++) assert.equal(db.allowAdminLogin(), true)
  assert.equal(db.allowAdminLogin(), false)
  now = 60000
  assert.equal(db.allowAdminLogin(), true)
})

test('Redis 管理树列表过滤状态桶，包含历史数据且忽略并发删除的树', async () => {
  const db = redisStore(async (command, ...args) => {
    if (command === 'SCAN') {
      assert.deepEqual(args, ['0', 'MATCH', 'xmas:tree:*', 'COUNT', 40])
      return ['4', ['xmas:tree:old', 'xmas:tree:old:pending', 'xmas:tree:gone']]
    }
    assert.equal(command, 'MGET')
    assert.deepEqual(args, ['xmas:tree:old', 'xmas:tree:gone'])
    return [JSON.stringify({ id: 'old' }), null]
  })
  assert.deepEqual(await db.listTrees(), { cursor: '4', trees: [{ id: 'old' }] })
})
