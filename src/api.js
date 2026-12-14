export async function api(path, data) {
  const response = await fetch('/api/' + path, {
    ...(data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  }).catch(() => {
    throw new Error('连接暂时中断，请检查网络后重试')
  })
  const json = await response.json().catch(() => {
    throw new Error('未收到 API 响应，请检查云函数配置')
  })
  if (!response.ok) throw new Error(json.error || '操作失败，请重试')
  return json
}
export const invite = (url) => `我给圣诞树留了一句话，你也来挂一个吧：${url}`

export const reviewReminder = (origin, treeId) =>
  `🎄 我给你的灵光圣诞树留了一份祝福，快来审核，让它挂上树吧！
${origin}/admin/${treeId}`

export async function copyText(text, clipboard = navigator.clipboard) {
  await clipboard.writeText(text)
}
