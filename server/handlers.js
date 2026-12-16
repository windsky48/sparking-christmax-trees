import { scrypt, randomBytes, randomUUID, timingSafeEqual, createHmac } from 'node:crypto'
import { promisify } from 'node:util'
import { storage } from './storage.js'
import { check, config, message, treeName, HttpError } from './validation.js'
import { authenticateAdmin, issueAdminToken } from './siteAdmin.js'

const derive = promisify(scrypt)
const validPassword = (p) => typeof p === 'string' && p.trim().length > 0 && p.length <= 128
async function authenticate(tree, password) {
  const [salt, digest] = tree.passwordHash.split(':')
  check(
    validPassword(password) &&
      timingSafeEqual(await derive(password, salt, 32), Buffer.from(digest, 'hex')),
    '管理密码错误',
    401,
  )
}
async function getTree(db, id) {
  const tree = id && (await db.getTree(id))
  check(tree, '找不到这棵圣诞树', 404)
  return tree
}
const result = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
async function parse(request) {
  check(
    /^application\/json(?:;|$)/i.test(request.headers.get('content-type') || ''),
    '请使用 JSON 提交',
    415,
  )
  check(Number(request.headers.get('content-length') || 0) <= 75 * 1024, '请求过大', 413)
  // Makers 提供解析后的 body，本地标准 Request 提供 ReadableStream。
  const raw = await request.body
  let body
  try {
    body = raw?.getReader ? await request.json() : typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch {
    throw new HttpError(400, '无效的 JSON')
  }
  check(body && typeof body === 'object' && !Array.isArray(body), '请提交 JSON 对象')
  return body
}
function endpoint(method, action) {
  return async ({ request, params = {}, env }) => {
    try {
      check(request.method === method, '请求方法不支持', 405)
      const body = method === 'POST' ? await parse(request) : {}
      return await action(storage(env), params.id, body, env)
    } catch (error) {
      if (error instanceof HttpError) return result({ error: error.message }, error.status)
      return result({ error: '服务暂不可用，请稍后重试或检查存储配置' }, 503)
    }
  }
}
export const create = endpoint('POST', async (db, _, { treeConfig, password }) => {
  const settings = config(treeConfig)
  check(validPassword(password), '请设置管理密码，最长 128 位')
  const id = randomUUID(),
    salt = randomBytes(16).toString('hex')
  const key = await derive(password, salt, 32)
  await db.putTree({
    id,
    treeConfig: settings,
    passwordHash: `${salt}:${key.toString('hex')}`,
    createdAt: Date.now(),
  })
  // 创建凭据仅回传给创建者，不替代管理密码。
  const ownerToken = createHmac('sha256', key).update(`owner:${id}`).digest('base64url')
  return result({ treeId: id, ownerToken }, 201)
})
async function list(db, id, status) {
  return (await db.list(id, status)).sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  )
}
export const show = endpoint('GET', async (db, id) => {
  const { treeConfig } = await getTree(db, id)
  return result({ treeConfig, messages: await list(db, id, 'approved') })
})
export const submit = endpoint('POST', async (db, treeId, body) => {
  const fields = message(body)
  await getTree(db, treeId)
  const id = randomUUID(),
    status = 'pending'
  const saved = await db.submit({ id, treeId, ...fields, status, createdAt: Date.now() })
  check(saved !== null, '找不到这棵圣诞树', 404)
  check(
    saved,
    '这棵树刚收到很多留言，请稍后再试（每分钟 5 条）',
    429,
  )
  return result({ id, status }, 201)
})
export const pending = endpoint('POST', async (db, id, { password }) => {
  await authenticate(await getTree(db, id), password)
  return result({ messages: await list(db, id, 'pending') })
})
export const review = endpoint('POST', async (db, id, { password, status }) => {
  check(status === 'approved' || status === 'rejected', '请选择通过或拒绝')
  const treeId = await db.getTreeId(id)
  await authenticate(await getTree(db, treeId), password)
  check(await db.review(treeId, id, status), '这条留言已审核，请刷新列表', 409)
  return result({ id, status })
})

async function allMessages(db, id) {
  const groups = await Promise.all(['pending', 'approved', 'rejected'].map((s) => list(db, id, s)))
  return groups.flat().sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}
export const ownerMessages = endpoint('POST', async (db, id, { password }) => {
  await authenticate(await getTree(db, id), password)
  return result({ messages: await allMessages(db, id) })
})
export const ownerRenameTree = endpoint('POST', async (db, id, { password, name }) => {
  await authenticate(await getTree(db, id), password)
  const normalized = treeName(name)
  check(await db.renameTree(id, normalized), '找不到这棵圣诞树', 404)
  return result({ name: normalized })
})
export const ownerDeleteMessage = endpoint('POST', async (db, id, { password }) => {
  const treeId = await db.getTreeId(id)
  await authenticate(await getTree(db, treeId), password)
  check(await db.deleteMessage(treeId, id), '找不到这条留言', 404)
  return result({ id, deleted: true })
})
export const adminLogin = endpoint('POST', async (db, _, { username, password }, env) => {
  // 使用共享存储限流，线上多个函数实例共同生效。
  check(await db.allowAdminLogin(), '登录尝试过于频繁，请一分钟后再试', 429)
  return result(issueAdminToken(env, username, password))
})
export const adminTrees = endpoint('POST', async (db, _, { token, cursor = '0' }, env) => {
  authenticateAdmin(env, token)
  check(typeof cursor === 'string' && /^\d{1,20}$/.test(cursor), '无效的分页游标')
  const page = await db.listTrees(cursor)
  return result({ cursor: page.cursor, trees: page.trees.map(({ id, createdAt }) => ({ id, createdAt })) })
})
export const adminMessages = endpoint('POST', async (db, id, { token }, env) => {
  authenticateAdmin(env, token)
  const { createdAt } = await getTree(db, id)
  return result({ tree: { id, createdAt }, messages: await allMessages(db, id) })
})
export const adminDeleteTree = endpoint('POST', async (db, id, { token }, env) => {
  authenticateAdmin(env, token)
  check(await db.deleteTree(id), '找不到这棵圣诞树', 404)
  return result({ id, deleted: true })
})
export const adminDeleteMessage = endpoint('POST', async (db, id, { token }, env) => {
  authenticateAdmin(env, token)
  const treeId = await db.getTreeId(id)
  check(treeId && await db.deleteMessage(treeId, id), '找不到这条留言', 404)
  return result({ id, deleted: true })
})
