import { build } from 'esbuild'
import { zipSync, unzipSync, strToU8 } from 'fflate'
import { readFile, writeFile, readdir, mkdir, stat, rename } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { defaults } from '../shared/treeConfig.js'

const files = {}
async function collect(dir, prefix = '') {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${item.name}`,
      name = prefix + item.name
    if (item.isDirectory()) await collect(path, name + '/')
    else if (item.isFile()) files[name] = await readFile(path)
  }
}
await collect('dist')
const functions = [
  'tree',
  'tree/[id]',
  'tree/[id]/messages',
  'tree/[id]/pending',
  'message/[id]/review',
  'tree/[id]/manage',
  'message/[id]/delete',
  'site-admin/login',
  'site-admin/trees',
  'site-admin/tree/[id]/messages',
  'site-admin/tree/[id]/delete',
  'site-admin/message/[id]/delete',
  'tree/[id]/name',
]
const paths = functions.map((f) => `cloud-functions/api/${f}.js`)
for (const file of paths) {
  const result = await build({
    entryPoints: [file],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    write: false,
    banner: {
      js: `import {createRequire as createNodeRequire} from 'node:module';const require=createNodeRequire(import.meta.url);`,
    },
  })
  files[file] = result.outputFiles[0].contents
}
const { rewrites } = JSON.parse(await readFile('edgeone.json', 'utf8'))
files['edgeone.json'] = strToU8(JSON.stringify({ rewrites }, null, 2))
files['package.json'] = strToU8(
  JSON.stringify({ name: 'winter-post-upload', type: 'module', private: true }, null, 2),
)
let licenses = ''
for (const name of ['react', 'react-dom', 'scheduler', 'lucide-react', 'pngjs', 'jpeg-js']) {
  licenses += `\n${name}\n` + (await readFile(`node_modules/${name}/LICENSE`, 'utf8')) + '\n'
}
files['licenses.txt'] = strToU8(licenses)
const zip = zipSync(files, { level: 8 })
const output = unzipSync(zip)
assert.ok(output['index.html'] && !Object.keys(output).some((k) => k.startsWith('dist/')))
assert.ok(Object.keys(output).length <= 20000)
for (const [name, bytes] of Object.entries(output)) {
  assert.ok(bytes.length <= 25000000, name)
  assert.deepEqual(Buffer.from(bytes), Buffer.from(files[name]))
}
// Windows 上开发服务可能占用目录。只归档旧入口引用的过期构建资源。
const existing = await stat('upload').catch((e) => {
  if (e.code !== 'ENOENT') throw e
})
if (existing) {
  const marker = JSON.parse(await readFile('upload/package.json', 'utf8'))
  assert.equal(marker.name, 'winter-post-upload', 'upload 文件夹已被占用')
  const previous = await readFile('upload/index.html', 'utf8')
  const archive = `node_modules/.cache/winter-upload-${Date.now()}`
  for (const [, name] of previous.matchAll(/"\/(assets\/index-[\w-]+\.(?:js|css))"/g)) {
    if (Object.hasOwn(output, name)) continue
    await mkdir(`${archive}/assets`, { recursive: true })
    await rename(`upload/${name}`, `${archive}/${name}`).catch((error) => {
      if (error.code !== 'ENOENT') throw error
    })
  }
}
for (const [name, bytes] of Object.entries(output)) {
  await mkdir(dirname(`upload/${name}`), { recursive: true })
  await writeFile(`upload/${name}`, bytes)
}
const [create, show, submit, pending, review, ownerMessages, ownerDeleteMessage,
  adminLogin, adminTrees, adminMessages, adminDeleteTree, adminDeleteMessage, ownerRenameTree] = await Promise.all(
  paths.map(async (p) => {
    const { onRequest } = await import(pathToFileURL(resolve('upload', p)))
    assert.equal(typeof onRequest, 'function')
    return onRequest
  }),
)
async function call(fn, id, body) {
  const request = {
    headers: new Headers({ 'content-type': 'application/json' }),
    method: body ? 'POST' : 'GET',
    body,
  }
  const res = await fn({ request, params: { id }, env: {
    STORAGE_DRIVER: 'memory', ADMIN_USERNAME: 'package-admin', ADMIN_PASSWORD: 'package-test-only',
  } })
  assert.ok(res.ok, await res.clone().text())
  return res.json()
}
const password = 'package-check'
const { treeId } = await call(create, undefined, { treeConfig: defaults, password })
await call(ownerRenameTree, treeId, { password, name: '打包测试树' })
assert.equal((await call(show, treeId)).treeConfig.name, '打包测试树')
const { id } = await call(submit, treeId, { content: '测试', authorName: '打包访客', ornamentType: 'star' })
assert.equal((await call(show, treeId)).messages.length, 0)
assert.equal((await call(pending, treeId, { password })).messages[0].id, id)
assert.equal((await call(pending, treeId, { password })).messages[0].authorName, '打包访客')
const { token } = await call(adminLogin, undefined, {
  username: 'package-admin', password: 'package-test-only',
})
assert.equal((await call(adminMessages, treeId, { token })).messages.length, 1)
assert.equal((await call(adminMessages, treeId, { token })).messages[0].authorName, '打包访客')
assert.equal((await call(adminMessages, treeId, { token })).messages[0].status, 'pending')
await call(review, id, { status: 'approved', password })
assert.equal((await call(show, treeId)).messages[0].id, id)
assert.equal((await call(show, treeId)).messages[0].authorName, '打包访客')
assert.equal((await call(ownerMessages, treeId, { password })).messages[0].authorName, '打包访客')
await call(ownerDeleteMessage, id, { password })
assert.equal((await call(show, treeId)).messages.length, 0)
assert.ok((await call(adminTrees, undefined, { token })).trees.some((t) => t.id === treeId))
const next = await call(submit, treeId, { content: '管理员删除测试', ornamentType: 'star' })
assert.equal((await call(adminMessages, treeId, { token })).messages[0].id, next.id)
assert.equal((await call(adminMessages, treeId, { token })).messages[0].authorName, '')
await call(adminDeleteMessage, next.id, { token })
await call(adminDeleteTree, treeId, { token })
assert.ok(!(await call(adminTrees, undefined, { token })).trees.some((t) => t.id === treeId))
await writeFile('Sparkling-Christmas-Tree.zip', zip)
console.log(
  `上传包校验通过，共 ${Object.keys(output).length} 个文件，最大 ${Math.max(...Object.values(output).map((f) => f.length))} 字节，ZIP ${zip.length} 字节。`,
)
