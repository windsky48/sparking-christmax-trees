import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyText, reviewReminder, invite } from '../src/api.js'
import { slots, place } from '../src/slots.js'
import { memoryStore } from '../server/storage.js'
import { ornaments, displayMessageAuthorName } from '../shared/treeConfig.js'

test('邀请语写入剪贴板接口，浏览器拒绝时通知 UI', async () => {
  const url = 'https://example.org/tree/test'
  let value
  await copyText(invite(url), {
    writeText(text) {
      value = text
    },
  })
  assert.equal(value, '我给圣诞树留了一句话，你也来挂一个吧：' + url)
  await assert.rejects(() =>
    copyText(invite(url), {
      writeText: async () => {
        throw Error('unavailable')
      },
    }),
  )
})
test('审核提醒仅附当前树的管理链接，复制受限时保留手动复制文本', async () => {
  const text = reviewReminder('https://example.org', 'tree-123')
  let copied
  await copyText(text, {
    writeText: (value) => {
      copied = value
    },
  })
  assert.equal(
    copied,
    `🎄 我给你的灵光圣诞树留了一份祝福，快来审核，让它挂上树吧！\nhttps://example.org/admin/tree-123`,
  )
  await assert.rejects(copyText(text, null))
})
test('留言署名的展示安全地回退到匿名好友', () => {
  for (const message of [undefined, null, {}, { authorName: '' }, { authorName: '  ' }, { authorName: 12 }])
    assert.equal(displayMessageAuthorName(message), '匿名好友')
  assert.equal(displayMessageAuthorName({ authorName: '  小风 🎄  ' }), '小风 🎄')
})
test('同类挂件占满一页不重叠', () => {
  for (const ornamentType of Object.keys(ornaments)) {
    const positions = place(slots.map(() => ({ ornamentType })))
    assert.equal(new Set(positions.map((m) => m.slot)).size, slots.length)
  }
  for (const [i, [x, y]] of slots.entries())
    for (const [a, b] of slots.slice(i + 1))
      assert.ok(Math.hypot(0.82 * 0.82 * (x - a), y - b) > 44)
})
test('限流窗口按 60 秒滚动', () => {
  let now = 0
  const db = memoryStore(() => now)
  db.putTree({ id: 'one' })
  const submit = () => db.submit({ treeId: 'one', id: String(now) })
  for (now = 0; now < 5; now++) assert.ok(submit())
  now = 59999
  assert.ok(!submit())
  now = 60000
  assert.ok(submit())
  assert.ok(!submit())
})
