import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Paintbrush, Check, Undo2, Eraser, Palette } from 'lucide-react'
import { paintLimits } from '../shared/treeConfig'
import { Pine } from './Tree'

const swatches = ['#fffaf1', '#ffce63', '#fc756d', '#ffafd6', '#aa96fa', '#70cffa', '#70e6aa']
const { maxStrokes, maxPoints, minWidth, maxWidth, minX, maxX, minY, maxY } = paintLimits
const pointCount = (lines) => lines.reduce((sum, line) => sum + line.points.length / 2, 0)
const clamp = (value, min, max) => Math.max(min, Math.min(max, Math.round(value)))

export default function LeafPainter({ c, change }) {
  const modal = useRef(null)
  const active = useRef(null)
  // 连续的指针事件可能在 React 下一次渲染前到达，下一笔需以最新草稿为准。
  const draft = useRef([])
  const [strokes, renderStrokes] = useState([])
  function setStrokes(next) {
    draft.current = next
    renderStrokes(next)
  }
  const [color, setColor] = useState(swatches[0])
  const [width, setWidth] = useState(22)
  const full = pointCount(strokes) >= maxPoints || strokes.length >= maxStrokes

  function open() {
    setStrokes(c.leafStrokes || [])
    modal.current.showModal()
  }
  function apply() {
    change({ ...c, leafStrokes: draft.current })
    modal.current.close()
  }
  // getScreenCTM 同时包含画板缩放和树冠宽度。反变换后记录树冠内的坐标。
  function append(e, force = false) {
    const stroke = active.current
    if (!stroke || stroke.pointer !== e.pointerId || stroke.points.length / 2 >= stroke.capacity)
      return
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    const x = clamp(local.x, minX, maxX),
      y = clamp(local.y, minY, maxY)
    const pts = stroke.points
    if (
      pts.length &&
      Math.hypot(x - pts.at(-2), y - pts.at(-1)) < (force ? 1 : Math.max(3, width / 5))
    )
      return
    pts.push(x, y)
    setStrokes([...stroke.base, { color, width, points: pts.slice() }])
  }
  function start(e) {
    if (active.current || e.button !== 0 || (!e.isPrimary && e.pointerType === 'touch')) return
    const base = draft.current
    const capacity = maxPoints - pointCount(base)
    if (capacity <= 0 || base.length >= maxStrokes) return
    if (e.buttons) e.currentTarget.setPointerCapture(e.pointerId)
    active.current = {
      pointer: e.pointerId,
      base,
      points: [],
      capacity,
    }
    append(e)
  }
  function stop(e) {
    if (active.current?.pointer !== e.pointerId) return
    if (e.type === 'pointerup') append(e, true)
    active.current = null
  }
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
        手绘树叶{c.leafStrokes?.length > 0 && <span>已画 {c.leafStrokes.length} 笔</span>}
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
          <svg className="paint-canvas" viewBox="-260 0 520 520" aria-label="在树冠上拖动画笔">
            <Pine c={{ ...c, leafStrokes: strokes }} drawing={drawing} />
          </svg>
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
              <button type="button" disabled={!strokes.length} onClick={() => setStrokes([])}>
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
