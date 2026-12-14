import { useRef, useState } from 'react'
import { Eraser, Check } from 'lucide-react'
export default function Doodle({ onChange }) {
  const ref = useRef(),
    active = useRef(null)
  const [ink, setInk] = useState('#d6473e')
  function clear() {
    ref.current.getContext('2d').clearRect(0, 0, 64, 64)
    onChange(null)
  }
  function draw(e, start = false) {
    const canvas = ref.current,
      ctx = canvas.getContext('2d')
    const r = canvas.getBoundingClientRect(),
      x = ((e.clientX - r.left) * 64) / r.width,
      y = ((e.clientY - r.top) * 64) / r.height
    if (start) {
      if (active.current !== null) return
      if (e.buttons) canvas.setPointerCapture(e.pointerId)
      active.current = e.pointerId
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = ink
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x, y)
    }
    if (active.current !== e.pointerId) return
    ctx.lineTo(x + 0.001, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x, y)
  }
  function finish(e) {
    if (active.current !== e.pointerId) return
    active.current = null
    const canvas = ref.current
    const png = canvas.toDataURL('image/png')
    if (atob(png.split(',')[1]).length <= 10240) return onChange(png)
    const tmp = document.createElement('canvas')
    tmp.width = tmp.height = 64
    const ctx = tmp.getContext('2d')
    ctx.fillStyle = '#fffaf2'
    ctx.fillRect(0, 0, 64, 64)
    ctx.drawImage(canvas, 0, 0)
    onChange(tmp.toDataURL('image/jpeg', 0.85))
  }
  return (
    <div className="doodle">
      <canvas
        aria-label="绘制挂件"
        width="64"
        height="64"
        ref={ref}
        onPointerDown={(e) => draw(e, true)}
        onPointerMove={(e) => draw(e)}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
      />
      <div>
        <strong>画一个挂件</strong>
        <div className="colors">
          {['#d6473e', '#146749', '#dfa62d', '#3963b9', '#222e38'].map((c) => (
            <button
              key={c}
              type="button"
              aria-label={'画笔 ' + c}
              style={{ background: c }}
              aria-pressed={ink === c}
              onClick={() => setInk(c)}
            >
              {ink === c && <Check size={14} />}
            </button>
          ))}
        </div>
        <button type="button" className="link" onClick={clear}>
          <Eraser size={15} />
          清空重画
        </button>
      </div>
    </div>
  )
}
