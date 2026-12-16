import { PNG } from 'pngjs'
import jpeg from 'jpeg-js'
import {
  choices,
  ranges,
  ornaments,
  paintLimits,
  treeNameLimit,
  messageAuthorNameLimit,
} from '../shared/treeConfig.js'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function check(ok, message, status = 400) {
  if (!ok) throw new HttpError(status, message)
}
export function treeName(value) {
  check(typeof value === 'string', '请输入有效的圣诞树名称')
  const name = value.trim()
  check(Array.from(name).length <= treeNameLimit, `圣诞树名称最多 ${treeNameLimit} 个字`)
  check(!/[\u0000-\u001f\u007f]/.test(name), '名称不能包含换行或控制字符')
  return name
}
export function config(value) {
  const result = {}
  for (const [key, options] of Object.entries(choices)) {
    check(
      typeof value?.[key] === 'string' && Object.hasOwn(options, value[key]),
      '请选择有效的树形和装饰',
    )
    result[key] = value[key]
  }
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const num = value[key]
    check(Number.isInteger(num) && num >= min && num <= max, '树的尺寸超出范围')
    result[key] = num
  }
  for (const key of ['leafColor', 'trunkColor']) {
    check(typeof value[key] === 'string' && /^#[0-9a-f]{6}$/i.test(value[key]), '请选择有效颜色')
    result[key] = value[key]
  }
  if (Object.hasOwn(value, 'name')) result.name = treeName(value.name)
  if (Object.hasOwn(value, 'leafStrokes')) result.leafStrokes = validateStrokes(value.leafStrokes)
  if (Object.hasOwn(value, 'leafDoodleData'))
    result.leafDoodleData = validateLeafDoodle(value.leafDoodleData)
  return result
}
function validateLeafDoodle(data) {
  const error = '树叶涂鸦必须是 50 KB 以内的 PNG 图片'
  check(typeof data === 'string' && data.length <= 68300, error)
  const match = /^data:image\/png;base64,([\w+/]+={0,2})$/.exec(data)
  check(match, error)
  const bytes = Buffer.from(match[1], 'base64')
  check(bytes.length > 0 && bytes.length <= 51200 && bytes.toString('base64') === match[1], error)
  try {
    check(
      bytes.length >= 24 &&
        bytes.readUInt32BE(16) > 0 &&
        bytes.readUInt32BE(16) <= 1024 &&
        bytes.readUInt32BE(20) > 0 &&
        bytes.readUInt32BE(20) <= 1024,
      error,
    )
    PNG.sync.read(bytes, { checkCRC: true })
  } catch {
    throw new HttpError(400, error)
  }
  return data
}
function validateStrokes(strokes) {
  const { maxStrokes, maxPoints, minWidth, maxWidth, minX, maxX, minY, maxY } = paintLimits
  check(Array.isArray(strokes) && strokes.length <= maxStrokes, '树叶涂鸦笔数异常')
  let remaining = maxPoints
  return strokes.map((stroke) => {
    const { color, width, points } = stroke ?? {}
    check(typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color), '无效的画笔颜色')
    check(Number.isInteger(width) && width >= minWidth && width <= maxWidth, '无效的画笔粗细')
    check(
      Array.isArray(points) &&
        points.length >= 2 &&
        points.length % 2 === 0 &&
        points.length <= remaining * 2,
      '无效的涂鸦点数',
    )
    remaining -= points.length / 2
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i],
        y = points[i + 1]
      check(
        Number.isInteger(x) &&
          x >= minX &&
          x <= maxX &&
          Number.isInteger(y) &&
          y >= minY &&
          y <= maxY,
        '无效的涂鸦坐标',
      )
    }
    return { color, width, points }
  })
}
function validateImage(data) {
  const error = '请使用 64×64 的 PNG 或 JPEG 涂鸦，大小不超过 10 KB'
  check(typeof data === 'string' && data.length <= 13680, error)
  const match = /^data:image\/(png|jpeg);base64,([\w+/]+={0,2})$/.exec(data)
  check(match, error)
  const bytes = Buffer.from(match[2], 'base64')
  check(bytes.length <= 10240 && bytes.toString('base64') === match[2], error)
  try {
    if (match[1] === 'png') {
      check(
        bytes.readUInt32BE(16) === 64 && bytes.readUInt32BE(20) === 64 && bytes[28] === 0,
        error,
      )
      const decoded = PNG.sync.read(bytes, { checkCRC: true })
      check(decoded.width === 64 && decoded.height === 64, error)
    } else {
      const decoded = jpeg.decode(bytes, {
        tolerantDecoding: false,
        maxResolutionInMP: 0.005,
        maxMemoryUsageInMB: 4,
      })
      check(decoded.width === 64 && decoded.height === 64, error)
    }
  } catch {
    throw new HttpError(400, error)
  }
  return data
}
export function message({ content, ornamentType, customImageData, authorName = '' }) {
  check(
    typeof content === 'string' && content.trim() && Array.from(content).length <= 200,
    '请输入 1–200 字的留言',
  )
  check(typeof authorName === 'string', '请输入有效的留言署名')
  const normalizedAuthorName = authorName.trim()
  check(
    Array.from(normalizedAuthorName).length <= messageAuthorNameLimit,
    `留言署名最多 ${messageAuthorNameLimit} 个字`,
  )
  check(!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(normalizedAuthorName), '留言署名不能包含换行或控制字符')
  check(
    typeof ornamentType === 'string' && Object.hasOwn(ornaments, ornamentType),
    '请选择有效挂件',
  )
  if (ornamentType !== 'custom') check(customImageData == null, '预设挂件不能携带图片')
  return {
    content: content.trim(),
    authorName: normalizedAuthorName,
    ornamentType,
    customImageData: ornamentType === 'custom' ? validateImage(customImageData) : null,
  }
}
