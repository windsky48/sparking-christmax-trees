import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { check } from './validation.js'

const digest = (value) => createHash('sha256').update(value).digest()
function credentials(env = {}) {
  const username = env.ADMIN_USERNAME ?? process.env.ADMIN_USERNAME
  const password = env.ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD
  check(typeof username === 'string' && username.length > 0 &&
    typeof password === 'string' && password.length > 0,
  '网站管理员尚未配置，请设置服务端管理员环境变量', 503)
  return { username, password, key: digest(JSON.stringify([username, password])) }
}
export function issueAdminToken(env, username, password, now = Date.now()) {
  const expected = credentials(env)
  check(typeof username === 'string' && username.length <= 256 &&
    typeof password === 'string' && password.length <= 1024, '用户名或密码错误', 401)
  const userMatches = timingSafeEqual(digest(username), digest(expected.username))
  const passwordMatches = timingSafeEqual(digest(password), digest(expected.password))
  check(userMatches && passwordMatches, '用户名或密码错误', 401)
  const expiresAt = now + 60 * 60 * 1000
  const payload = Buffer.from(JSON.stringify({ purpose: 'site-admin', expiresAt,
    nonce: randomBytes(16).toString('hex') })).toString('base64url')
  const signature = createHmac('sha256', expected.key).update(payload).digest('base64url')
  return { token: `${payload}.${signature}`, expiresAt }
}
export function authenticateAdmin(env, token, now = Date.now()) {
  const { key } = credentials(env)
  check(typeof token === 'string' && token.length <= 1024, '请先登录网站管理员', 401)
  const parts = token.split('.')
  check(parts.length === 2 && /^[\w-]+$/.test(parts[0]) && /^[\w-]{43}$/.test(parts[1]),
    '管理员登录已失效，请重新登录', 401)
  const [payload, signature] = parts
  const expected = createHmac('sha256', key).update(payload).digest()
  const actual = Buffer.from(signature, 'base64url')
  check(actual.length === expected.length && timingSafeEqual(expected, actual),
    '管理员登录已失效，请重新登录', 401)
  let data
  try { data = JSON.parse(Buffer.from(payload, 'base64url').toString()) } catch { /* checked below */ }
  check(data?.purpose === 'site-admin' && Number.isSafeInteger(data.expiresAt) &&
    data.expiresAt > now && data.expiresAt <= now + 60 * 60 * 1000,
  '管理员登录已失效，请重新登录', 401)
}
