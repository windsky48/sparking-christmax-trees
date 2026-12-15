import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Paintbrush, Check, Undo2, Eraser, Palette } from 'lucide-react'
import { paintLimits } from '../shared/treeConfig'
import { Pine, widthScale } from './Tree'

const swatches = ['#fffaf1', '#ffce63', '#fc756d', '#ffafd6', '#aa96fa', '#70cffa', '#70e6aa']
const { maxStrokes, maxPoints, minWidth, maxWidth, minX, maxX, minY, maxY } = paintLimits
const pointCount = (lines) => lines.reduce((sum, line) => sum + line.points.length / 2, 0)
const clamp = (value, min, max) => Math.max(min, Math.min(max, Math.round(value)))

function branch(w, h, shape, leaf, n) {
  let d = `M0 0 Q${w * (shape === 'round' ? 0.86 : 0.36)} ${h * 0.64} ${w} ${h}`
  const step = (2 * w) / n
  for (let j = 1; j <= n; j++) {
    const x = w - step * j,
      y = h + Math.sin((j * Math.PI) / n) * 14
    d +=
      leaf === 'point'
        ? `L${x + step * 0.48} ${y - 16} L${x} ${y}`
        : leaf === 'wave'
          ? `Q${x + step / 2} ${y + 24} ${x} ${y}`
          : `L${x} ${y}`
  }
  return d + `Q${-w * (shape === 'round' ? 0.86 : 0.36)} ${h * 0.64} 0 0Z`
}
const layers = [
  [203, 239, 187],
  [172, 191, 159],
  [138, 142, 134],
  [104, 98, 107],
  [72, 64, 75],
]

function canopyPath(c) {
  const result = new Path2D()
  layers.forEach(([w, top, h], i) => {
    result.addPath(
      new Path2D(branch(w, h, c.shape, c.leafShape, 11 - 2 * i)),
      new DOMMatrix().translate(0, top),
    )
  })
  return result
}

export default function LeafPainter({ c, change }) {
  const modal = useRef(null)
  const canvas = useRef(null)
  const active = useRef(null)
  const draft = useRef([])
  const [strokes, renderStrokes] = useState([])
  const [baseData, setBaseData] = useState(null)
  const [baseImage, setBaseImage] = useState(null)
  const [color, setColor] = useState(swatches[0])
  const [width, setWidth] = useState(22)
  const full = pointCount(strokes) >= maxPoints || strokes.length >= maxStrokes

  function setStrokes(next) {
    draft.current = next
    renderStrokes(next)
  }
  function open() {
    setBaseData(c.leafDoodleData || null)
    setBaseImage(null)
    setStrokes(c.leafStrokes || [])
    modal.current.showModal()
  }
  function apply() {
    if (!baseImage && !draft.current.length) {
      const { leafDoodleData, ...rest } = c
      change({ ...rest, leafStrokes: [] })
      modal.current.close()
      return
    }
    const output = document.createElement('canvas')
    output.width = 420
    output.height = 420
    const ctx = output.getContext('2d')
    ctx.save()
    ctx.translate(210, -60)
    ctx.clip(canopyPath(c))
    if (baseImage) ctx.drawImage(baseImage, -210, 60, 420, 420)
    for (const { color: ink, width: lineWidth, points } of draft.current) {
      ctx.strokeStyle = ink
      ctx.fillStyle = ink
      ctx.lineWidth = lineWidth
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (points.length === 2) {
        ctx.beginPath()
        ctx.arc(points[0], points[1], lineWidth / 2, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.moveTo(points[0], points[1])
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
        ctx.stroke()
      }
    }
    ctx.restore()
    change({ ...c, leafDoodleData: output.toDataURL('image/png'), leafStrokes: [] })
    modal.current.close()
  }
  function localPoint(e) {
    const rect = canvas.current.getBoundingClientRect()
    const scale = widthScale(c)
    return {
      x: (((e.clientX - rect.left) / rect.width) * 530 - 265) / scale,
      y: ((e.clientY - rect.top) / rect.height) * 562 - 8,
    }
  }
  function onLeaf(x, y) {
    const scale = widthScale(c)
    return layers.some(([w, top, h], i) => {
      const path = new Path2D(branch(w, h, c.shape, c.leafShape, 11 - 2 * i))
      const hit = document.createElement('canvas').getContext('2d')
      return hit.isPointInPath(path, x / scale, y - top)
    })
  }
  function start(e) {
    if (active.current || e.button !== 0 || (!e.isPrimary && e.pointerType === 'touch')) return
    const { x, y } = localPoint(e)
    if (x < minX || x > maxX || y < minY || y > maxY || !onLeaf(x, y)) return
    const base = draft.current
    const capacity = maxPoints - pointCount(base)
    if (capacity <= 0 || base.length >= maxStrokes) return
    e.currentTarget.setPointerCapture(e.pointerId)
    active.current = { pointer: e.pointerId, base, points: [], capacity }
    append(e)
  }
  function append(e, force = false) {
    const stroke = active.current
    if (!stroke || stroke.pointer !== e.pointerId || stroke.points.length / 2 >= stroke.capacity) return
    const { x, y } = localPoint(e)
    const px = clamp(x, minX, maxX), py = clamp(y, minY, maxY)
    const pts = stroke.points
    if (pts.length && Math.hypot(px - pts.at(-2), py - pts.at(-1)) < (force ? 1 : Math.max(3, width / 5)))
      return
    pts.push(px, py)
    setStrokes([...stroke.base, { color, width, points: pts.slice() }])
  }
  function stop(e) {
    if (active.current?.pointer !== e.pointerId) return
    if (e.type === 'pointerup') append(e, true)
    active.current = null
  }
  useEffect(() => {
    if (!baseData) return
    const image = new Image()
    image.onload = () => setBaseImage(image)
    image.src = baseData
  }, [baseData])
  useEffect(() => {
    const target = canvas.current
    if (!target) return
    const ctx = target.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, target.width, target.height)
    const scale = widthScale(c)
    ctx.setTransform(2 * scale, 0, 0, 2, 520, 16)
    ctx.save()
    ctx.clip(canopyPath(c))
    if (baseImage) ctx.drawImage(baseImage, -210, 60, 420, 420)
    for (const { color: ink, width: lineWidth, points } of strokes) {
      ctx.strokeStyle = ink
      ctx.fillStyle = ink
      ctx.lineWidth = lineWidth
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (points.length === 2) {
        ctx.beginPath()
        ctx.arc(points[0], points[1], lineWidth / 2, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.moveTo(points[0], points[1])
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
        ctx.stroke()
      }
    }
    ctx.restore()
  }, [strokes, baseImage, c, canvas])
  const drawing = {
    onPointerDown: start,
    onPointerMove: (e) => append(e),
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
  }
  return (
    <>
      <button type="button" className="paint-open" aria-haspopup="dialog" onClick={open}>
        <Paintbrush size={17} />
        手绘树叶{c.leafDoodleData && <span>已上色</span>}
      </button>
      {createPortal(
        <dialog
          className="paint-dialog"
          ref={modal}
          onClose={() => {
            active.current = null
          }}
          aria-labelledby="paint-title"
        >
          <div className="paint-head">
            <button type="button" onClick={() => modal.current.close()}>
              取消
            </button>
            <h2 id="paint-title">手绘树叶</h2>
            <button type="button" onClick={apply}>
              完成
            </button>
          </div>
          <div className="paint-stage">
            <svg className="paint-tree" viewBox="-265 -8 530 562" aria-hidden="true">
              <Pine c={{ ...c, leafStrokes: [], leafDoodleData: null }} />
            </svg>
            <canvas
              className="paint-overlay"
              ref={canvas}
              width="1060"
              height="1124"
              aria-label="在树冠上拖动画笔"
              {...drawing}
            />
          </div>
          <div className="paint-controls">
            <p role="status">
              {full ? '画板已满，请撤销或清空后继续' : '选好颜色，在树叶上轻点或拖动上色'}
            </p>
            <div className="colors">
              {swatches.map((ink) => (
                <button
                  key={ink}
                  type="button"
                  aria-label={'画笔颜色 ' + ink}
                  aria-pressed={color === ink}
                  style={{ background: ink }}
                  onClick={() => setColor(ink)}
                >
                  {color === ink && <Check size={16} color="#153d39" />}
                </button>
              ))}
              <label
                className="picker"
                style={swatches.includes(color) ? {} : { background: color }}
              >
                <Palette size={16} />
                <input
                  type="color"
                  aria-label="自定义画笔颜色"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                />
              </label>
            </div>
            <label className="slider">
              画笔粗细
              <input
                type="range"
                min={minWidth}
                max={maxWidth}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
              />
              <span>{width}</span>
            </label>
            <div className="options">
              <button
                type="button"
                disabled={!strokes.length}
                onClick={() => setStrokes(draft.current.slice(0, -1))}
              >
                <Undo2 size={16} />
                撤销
              </button>
              <button type="button" disabled={!strokes.length && !baseData} onClick={() => {
                setBaseData(null)
                setBaseImage(null)
                setStrokes([])
              }}>
                <Eraser size={16} />
                清空涂鸦
              </button>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
