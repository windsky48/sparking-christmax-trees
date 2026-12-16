import { useId, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { place, slots } from './slots'
import { displayMessageAuthorName } from '../shared/treeConfig'

const gold = '#ffce63',
  red = '#db4747',
  cream = '#fff3d2'
const star = 'M0 -20 L6 -7 20 -6 10 4 12 18 0 11 -12 18 -10 4 -20 -6 -6 -7Z'
const shine = 'M0 -11 Q1 -1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 -1 0 -11'
export function Ornament({ type, image }) {
  switch (type) {
    case 'custom':
      return (
        <>
          <circle r="22" fill="#fffaf2" stroke={gold} strokeWidth="2" />
          <image href={image} x="-16" y="-16" width="32" height="32" />
        </>
      )
    case 'letter':
      return (
        <g transform="rotate(-10)">
          <rect x="-20" y="-14" width="40" height="28" rx="4" fill={cream} />
          <path d="M-19 -11 L0 3 19 -11" stroke="#c69b60" strokeWidth="2" fill="none" />
          <circle r="5" fill={red} />
        </g>
      )
    case 'sock':
      return (
        <g transform="rotate(15)">
          <path d="M-6 -14 H12 V9 Q12 19 3 19 H-12 C-24 17 -20 4 -10 4 H-6Z" fill={red} />
          <path d="M-8 -14H14" stroke={cream} strokeWidth="9" strokeLinecap="round" />
          <path d="M-14 6Q-7 9 -11 18 M12 5Q3 5 5 18" stroke={cream} strokeWidth="5" fill="none" />
        </g>
      )
    case 'ball':
      return (
        <>
          <rect x="-5" y="-21" width="10" height="8" rx="2" fill={gold} />
          <circle cy="2" r="17" fill={red} />
          <path d="M-16 -2Q0 5 16 -2M-15 6Q0 13 15 6" fill="none" stroke={cream} strokeWidth="3" />
          <ellipse cx="-6" cy="-9" rx="4" ry="2" fill="#fff9" transform="rotate(-22)" />
        </>
      )
    case 'bow':
      return (
        <g fill={red} stroke="#b53339" strokeWidth="1.5">
          <path d="M-3 0L-16 21 -8 19 -5 23 0 3 6 23 9 19 16 21 3 0Z" />
          <path d="M0 0Q-25 -22 -21 -3Q-24 15 0 4Q24 15 21 -3Q25 -22 0 0" />
          <rect x="-5" y="-6" width="10" height="13" rx="4" fill="#fa6961" />
        </g>
      )
    case 'bell':
      return (
        <>
          <circle cy="15" r="5" fill="#e48b30" />
          <path
            d="M-18 13C-9 2 -17 -15 0 -15C17 -15 9 2 18 13Z"
            fill={gold}
            stroke={cream}
            strokeWidth="2"
          />
          <circle cy="-15" r="5" fill={red} />
        </>
      )
    case 'star':
      return (
        <>
          <path d={star} strokeLinejoin="round" stroke="#ffeeb4" strokeWidth="3" fill={gold} />
          <path d="M0 0V-20L6 -7 20 -6 0 0 12 18 0 11 -12 18Z" fill="#fff3ad" />
        </>
      )
    default:
      return null
  }
}

export function Icon({ type, image, size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="-25 -25 50 50" aria-hidden="true">
      <Ornament type={type} image={image} />
    </svg>
  )
}
function Gift({ x, y, w, h, color, ribbon, angle }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <rect x={-w / 2} y={-h} width={w} height={h} fill={color} rx="4" />
      <path d={`M${-w / 2} ${-h + 6}h${w}`} stroke="#0002" strokeWidth="17" />
      <rect x={-w / 2 - 3} y={-h - 3} width={w + 6} height="13" rx="3" fill={color} />
      <rect x="-6" y={-h - 3} width="12" height={h + 3} fill={ribbon} />
      <path
        transform={`translate(0 ${-h - 3})`}
        d="M0 0 C-30 0 -23 -27 -10 -14 L0 0 C30 0 23 -27 10 -14Z"
        fill="none"
        stroke={ribbon}
        strokeWidth="5"
      />
      {[-1, 1].map((i) => (
        <path
          key={i}
          d={shine}
          fill="#fff8"
          transform={`translate(${i * w * 0.29} ${-h * 0.4}) scale(.5)`}
        />
      ))}
    </g>
  )
}
function Ground({ type, y }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <ellipse cy="4" rx="192" ry="18" fill="#081a3166" />
      {type !== 'none' && (
        <>
          <ellipse rx="187" ry="19" fill="#dbedfa" />
          <ellipse cy="-5" rx="172" ry="14" fill="#f6fbff" />
        </>
      )}
      {type === 'gifts' && (
        <>
          <Gift x={-93} y={1} w={76} h={60} color="#c93643" ribbon="#ffce73" angle={-6} />
          <Gift x={-44} y={12} w={53} h={40} color="#ffd393" ribbon="#e55349" angle={3} />
          <Gift x={80} y={8} w={65} h={51} color="#e35046" ribbon="#fff1c4" angle={5} />
          <Gift x={127} y={12} w={40} h={32} color="#52ab98" ribbon="#fbd675" angle={-7} />
        </>
      )}
      {type === 'snowman' && (
        <g transform="translate(112 -31)">
          <circle r="36" fill="white" />
          <circle cy="-50" r="26" fill="white" />
          <path d="M-22 -30Q0 -23 23 -30L29 -2" fill="none" stroke={red} strokeWidth="11" />
          <path d="M0 -48L-21 -43 0 -42" fill="#fc9c42" />
          <path
            d="M-33 -70H30M-16 -88H15V-70H-16Z"
            stroke="#28384b"
            strokeWidth="8"
            fill="#28384b"
          />
          {[
            [-12, -52],
            [6, -52],
            [0, -10],
            [0, 6],
          ].map(([x, y]) => (
            <circle key={x + ':' + y} cx={x} cy={y} r="3" />
          ))}
        </g>
      )}
    </g>
  )
}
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
export function widthScale(c) {
  return (c.leafWidth / 100) * (c.shape === 'round' ? 1.06 : c.shape === 'tall' ? 0.82 : 1)
}
export function Pine({ c, mini = false, drawing }) {
  const clip = useId()
  const layers = [
    [203, 239, 187],
    [172, 191, 159],
    [138, 142, 134],
    [104, 98, 107],
    [72, 64, 75],
  ].map(([w, top, h], i) => ({ top, d: branch(w, h, c.shape, c.leafShape, 11 - 2 * i) }))
  const scale = widthScale(c),
    base = 442 + c.trunkLength
  return (
    <>
      {!mini && <Ground type={c.ground} y={base} />}
      <rect
        x={-c.trunkWidth / 2}
        y="389"
        width={c.trunkWidth}
        height={base - 389}
        rx="5"
        fill={c.trunkColor}
      />
      <rect y="389" width={c.trunkWidth / 2} height={base - 389} rx="4" fill="#0002" />
      <g transform={`scale(${scale} 1)`}>
        {layers.map(({ top, d }, i) => {
          return (
            <g key={i} transform={`translate(0 ${top})`}>
              <path
                d={d}
                fill={c.leafColor}
                strokeLinejoin="round"
                stroke={c.leafColor}
                strokeWidth="7"
              />
              <path
                d={d}
                fill={i < 2 ? '#002b2b' : '#e3ffc6'}
                opacity={[0.34, 0.18, 0, 0.065, 0.14][i]}
              />
              <path d={d} fill="url(#needles)" />
            </g>
          )
        })}
        {(drawing || c.leafStrokes?.length > 0 || c.leafDoodleData) && (
          <>
            <defs>
              <clipPath id={clip}>
                {layers.map(({ top, d }) => (
                  <path key={top} d={d} transform={`translate(0 ${top})`} />
                ))}
              </clipPath>
            </defs>
            <g className="leaf-ink" clipPath={`url(#${clip})`} {...drawing}>
              {drawing && <rect x="-210" y="60" width="420" height="420" fill="transparent" />}
              {c.leafStrokes?.map(({ color, width, points }, i) =>
                points.length === 2 ? (
                  <circle key={i} cx={points[0]} cy={points[1]} r={width / 2} fill={color} />
                ) : (
                  <polyline
                    key={i}
                    points={points.join(' ')}
                    fill="none"
                    stroke={color}
                    strokeWidth={width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ),
              )}
              {c.leafDoodleData && (
                <image
                  href={c.leafDoodleData}
                  x="-210"
                  y="60"
                  width="420"
                  height="420"
                  preserveAspectRatio="none"
                />
              )}
            </g>
          </>
        )}
      </g>
      {!mini &&
        [
          [-1, 133, 46],
          [1, 209, 88],
          [-1, 282, 122],
          [1, 356, 157],
          [-1, 427, 185],
        ].map(([side, y, w], row) => {
          const point = (t) => [
            (t * 2 - 1) * w * scale * (0.84 + side * (t - 0.5) * 0.22),
            y - 12 + side * (t - 0.5) * 24 + Math.sin(t * Math.PI) * 13,
          ]
          const n = 5 + row * 3
          return (
            <g key={row}>
              <polyline
                fill="none"
                stroke="#f5d690"
                strokeWidth="2.6"
                points={Array.from({ length: 25 }, (_, i) => point(i / 24).join(',')).join(' ')}
              />
              {Array.from({ length: n }, (_, i) => {
                const [x, cy] = point(i / (n - 1))
                return (
                  <g key={i} transform={`translate(${x} ${cy})`}>
                    <circle
                      r="16"
                      fill="url(#light)"
                      className="glow"
                      style={{ animationDelay: `${-i * 0.41}s` }}
                    />
                    <circle r="3.8" fill="#fff6b4" />
                  </g>
                )
              })}
            </g>
          )
        })}
      {c.topper !== 'none' && (
        <g transform="translate(0 54) scale(1.76)">
          <circle r="40" fill="url(#light)" />
          <Ornament type={c.topper} />
        </g>
      )}
    </>
  )
}
export default function Tree({ c, messages = [], publicView = false }) {
  const [page, setPage] = useState(0),
    [selected, select] = useState(null)
  const pages = Math.ceil(messages.length / slots.length)
  const occupied = place(messages.slice(page * slots.length, (page + 1) * slots.length))
  return (
    <div className="stage">
      <svg className="pine" viewBox="-265 -8 530 562" aria-label="圣诞树预览">
        <defs>
          <linearGradient id="needles" x2=".28" y2="1">
            <stop stopColor="#031c24" stopOpacity=".56" />
            <stop offset=".66" stopColor="#031c24" stopOpacity=".1" />
            <stop offset="1" stopColor="#91e2ab" stopOpacity=".1" />
          </linearGradient>
          <radialGradient id="light">
            <stop stopColor="#fff6a7" stopOpacity=".86" />
            <stop offset=".32" stopColor="#ffeabb" stopOpacity=".35" />
            <stop offset="1" stopColor="#ffcf6a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {[
          [-131, 118, 1],
          [-187, 220, 0.65],
          [99, 83, 0.7],
          [170, 167, 1],
          [203, 322, 0.7],
          [-212, 362, 1.2],
          [152, 248, 0.45],
          [-75, 60, 0.5],
          [66, 32, 0.42],
        ].map(([x, y, s]) => (
          <path key={x} d={shine} fill={cream} transform={`translate(${x} ${y}) scale(${s})`} />
        ))}
        <Pine c={c} />
        {slots.map(([x, y], i) => {
          const m = occupied.find((o) => o.slot === i)
          const transform = `translate(${x * widthScale(c)} ${y})`
          if (!m)
            return (
              <g key={i} transform={transform}>
                <g transform={`scale(${i % 3 === 0 ? 0.64 : 0.49})`}>
                  <Ornament type={i % 4 === 2 ? 'star' : i % 5 === 4 ? 'bow' : 'ball'} />
                </g>
              </g>
            )
          return (
            <g
              className="hanging"
              key={m.id}
              role="button"
              aria-label={'查看留言 ' + (page * slots.length + occupied.indexOf(m) + 1)}
              tabIndex="0"
              onClick={() => select(m)}
              onKeyDown={(e) => {
                if (['Enter', ' '].includes(e.key)) {
                  e.preventDefault()
                  select(m)
                }
              }}
              transform={transform}
            >
              <circle r="22" stroke="#fff6bf" fill="#103b39" strokeDasharray="3 3" />
              <g transform="scale(.91)">
                <Ornament type={m.ornamentType} image={m.customImageData} />
              </g>
            </g>
          )
        })}
      </svg>
      {publicView && (
        <div className="pagination">
          {pages > 1 && (
            <button aria-label="上一页" disabled={!page} onClick={() => setPage(page - 1)}>
              <ChevronLeft />
            </button>
          )}
          {messages.length
            ? `点击光圈挂件读留言 · ${pages > 1 ? `${page + 1} / ${pages}` : `共 ${messages.length} 条`}`
            : '还没有公开留言，来挂第一份祝福吧'}
          {pages > 1 && (
            <button
              aria-label="下一页"
              disabled={page >= pages - 1}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          )}
        </div>
      )}
      {selected && (
        <div
          className="note"
          role="dialog"
          aria-label="好友留言"
          onKeyDown={(e) => {
            if (e.key === 'Escape') select(null)
          }}
        >
          <button autoFocus aria-label="关闭" onClick={() => select(null)}>
            <X size={17} />
          </button>
          <Icon type={selected.ornamentType} image={selected.customImageData} size={46} />
          <p>{selected.content}</p>
          <small className="message-author">来自：{displayMessageAuthorName(selected)}</small>
          <small>{new Date(selected.createdAt).toLocaleDateString()}</small>
        </div>
      )}
    </div>
  )
}
