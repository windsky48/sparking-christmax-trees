import test from 'node:test'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import jpeg from 'jpeg-js'
import { defaults } from '../shared/treeConfig.js'
import { onRequest as create } from '../cloud-functions/api/tree.js'
import { onRequest as show } from '../cloud-functions/api/tree/[id].js'
import { onRequest as submit } from '../cloud-functions/api/tree/[id]/messages.js'
import { onRequest as pending } from '../cloud-functions/api/tree/[id]/pending.js'
import { onRequest as review } from '../cloud-functions/api/message/[id]/review.js'

const password = '测试密码🎄123'
const entry = { content: '冬日平安', ornamentType: 'star' }
async function call(fn, id, body, expected = 200) {
  const request = new Request(
    'http://localhost/',
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  )
  const res = await fn({ request, params: { id }, env: { STORAGE_DRIVER: 'memory' } })
  const data = await res.json()
  assert.equal(res.status, expected, JSON.stringify(data).slice(0, 200))
  return data
}
async function plant() {
  const data = await call(create, null, { treeConfig: defaults, password }, 201)
  assert.ok(data.treeId && data.ownerToken)
  return data.treeId
}
test('树主人校验、待审隔离、通过与拒绝', async () => {
  const id = await plant()
  const a = await call(submit, id, { ...entry, status: 'approved' }, 201)
  const b = await call(submit, id, entry, 201)
  assert.equal(a.status, 'pending')
  assert.deepEqual(await call(show, id), { treeConfig: defaults, messages: [] })
  await call(pending, id, { password: 'wrong' }, 401)
  await call(review, a.id, { password: 'wrong', status: 'approved' }, 401)
  assert.equal((await call(pending, id, { password })).messages.length, 2)
  await call(review, a.id, { password, status: 'approved' })
  await call(review, b.id, { password, status: 'rejected' })
  await call(review, b.id, { password, status: 'approved' }, 409)
  assert.deepEqual(
    (await call(show, id)).messages.map((m) => m.id),
    [a.id],
  )
  assert.equal((await call(pending, id, { password })).messages.length, 0)
})
test('200 个 Unicode 码点、图片类型、解码和 10KB 边界', async () => {
  const id = await plant()
  for (const content of ['  ', '🌲'.repeat(201), false])
    await call(submit, id, { ...entry, content }, 400)
  const image = { width: 64, height: 64, data: Buffer.alloc(16384, 255) }
  const png = PNG.sync.write(image).toString('base64')
  const jpg = jpeg.encode(image).data.toString('base64')
  const post = (customImageData, status) =>
    call(submit, id, { content: '🌲'.repeat(200), ornamentType: 'custom', customImageData }, status)
  for (const value of [
    'data:image/gif;base64,' + png,
    'data:image/jpeg;base64,' + png,
    'data:image/png;base64,Zm9v',
    'data:image/png;base64,' + Buffer.alloc(10241).toString('base64'),
    null,
  ])
    await post(value, 400)
  await call(submit, id, { ...entry, customImageData: 'x' }, 400)
  for (const url of ['data:image/png;base64,' + png, 'data:image/jpeg;base64,' + jpg]) {
    const { id: mid } = await post(url, 201)
    await call(review, mid, { password, status: 'approved' })
    assert.ok((await call(show, id)).messages.some((m) => m.customImageData === url))
  }
})
test('并发时每树限 5 条，其他树独立', async () => {
  const id = await plant()
  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      submit({
        request: {
          method: 'POST',
          headers: new Headers({ 'content-type': 'application/json' }),
          body: Promise.resolve(entry),
        },
        params: { id },
        env: { STORAGE_DRIVER: 'memory' },
      }),
    ),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 201, 201, 201, 201, 429, 429, 429])
  await call(submit, await plant(), entry, 201)
})
test('配置、密码、树 ID 和方法校验', async () => {
  await call(create, null, { password, treeConfig: { ...defaults, leafColor: 'url(x)' } }, 400)
  await call(create, null, { password: '', treeConfig: defaults }, 400)
  await call(show, 'missing', undefined, 404)
  await call(create, null, undefined, 405)
})
