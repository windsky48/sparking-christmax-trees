import { PNG } from 'pngjs'
import jpeg from 'jpeg-js'
import { choices, ranges, ornaments } from '../shared/treeConfig.js'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function check(ok, message, status = 400) {
  if (!ok) throw new HttpError(status, message)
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
  return result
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
export function message({ content, ornamentType, customImageData }) {
  check(
    typeof content === 'string' && content.trim() && Array.from(content).length <= 200,
    '请输入 1–200 字的留言',
  )
  check(
    typeof ornamentType === 'string' && Object.hasOwn(ornaments, ornamentType),
    '请选择有效挂件',
  )
  if (ornamentType !== 'custom') check(customImageData == null, '预设挂件不能携带图片')
  return {
    content: content.trim(),
    ornamentType,
    customImageData: ornamentType === 'custom' ? validateImage(customImageData) : null,
  }
}
