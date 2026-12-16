export const messageAuthorNameLimit = 20
export const displayMessageAuthorName = (message) =>
  typeof message?.authorName === 'string' && message.authorName.trim()
    ? message.authorName.trim()
    : '匿名好友'

export const treeNameLimit = 40
export const defaultTreeName = '圣诞树'
export const displayTreeName = (config) => config?.name || defaultTreeName

export const choices = {
  shape: { classic: '经典松树', round: '圆润冷杉', tall: '修长雪松' },
  leafShape: { wave: '波浪', point: '尖叶', smooth: '平滑' },
  topper: { star: '星星', bow: '蝴蝶结', bell: '铃铛', none: '无' },
  ground: { gifts: '礼物', snowman: '雪人', snow: '积雪', none: '无' },
}
export const ranges = { leafWidth: [82, 115], trunkWidth: [24, 64], trunkLength: [35, 78] }
export const ornaments = {
  star: '星星',
  ball: '彩球',
  letter: '信封',
  sock: '袜子',
  custom: '涂鸦',
}
export const defaults = {
  shape: 'classic',
  leafShape: 'wave',
  leafColor: '#197758',
  leafWidth: 100,
  trunkWidth: 42,
  trunkLength: 58,
  trunkColor: '#885039',
  topper: 'star',
  ground: 'gifts',
}

// 未缩放的 SVG 树冠坐标。限制整棵树的点数，使请求保持在 24 KiB 内。
export const paintLimits = {
  maxStrokes: 96,
  maxPoints: 1700,
  minWidth: 4,
  maxWidth: 64,
  minX: -210,
  maxX: 210,
  minY: 60,
  maxY: 480,
}
