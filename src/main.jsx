import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Mail,
  TreePine,
  LockKeyhole,
  Check,
  Eye,
  EyeOff,
  ArrowRight,
  Send,
  Copy,
  RotateCcw,
  RefreshCw,
  Star,
  Gift,
  Palette,
  ChevronLeft,
  Info,
  PenLine,
  LogOut,
  X,
  Shuffle,
} from 'lucide-react'
import {
  defaults,
  choices,
  ranges,
  ornaments,
  treeNameLimit,
  messageAuthorNameLimit,
  displayMessageAuthorName,
  displayTreeName,
} from '../shared/treeConfig'
import { api, invite, reviewReminder, copyText } from './api'
import Tree, { Icon, Pine } from './Tree'
import Doodle from './Doodle'
import LegalLinks, { ConsentGate } from './Legal'
import LeafPainter from './LeafPainter'
import SiteAdmin from './SiteAdmin'
import './styles.css'

const [, route, id] = location.pathname.match(/^\/(tree|admin)\/([\w-]+)\/?$/) || []
const treePath = '/tree/' + id
const siteAdmin = /^\/22222\/admin\/?$/.test(location.pathname)
function Night() {
  return (
    <div aria-hidden="true" className="night">
      <div className="moon" />
      {Array.from({ length: 115 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 39.776) % 100}%`,
            top: `${(i * i * 13.785) % 100}%`,
            width: 2 + (i % 4),
            opacity: 0.16 + (i % 7) * 0.1,
            animationDelay: -i * 0.78 + 's',
          }}
        />
      ))}
      <svg viewBox="0 0 1440 320" preserveAspectRatio="none">
        <defs>
          <path
            id="fir"
            d="M0 0L-19 52 -10 50 -32 89 -19 85 -43 126 -30 123 -53 162 -6 159 -6 182 6 182 6 159 53 162 30 123 43 126 19 85 32 89 10 50 19 52Z"
          />
        </defs>
        {[0, 1].map((row) => (
          <g key={row} fill={row ? '#0b2834' : '#235059'} opacity={row ? 1 : 0.58}>
            {Array.from({ length: 32 }, (_, i) => {
              const scale =
                0.22 +
                ((i * 7 + row * 6) % 11) * 0.05 +
                Math.max(0, 1 - Math.min(i, 31 - i) / 6) * 0.8
              return (
                <use
                  key={i}
                  href="#fir"
                  transform={`translate(${i * 47} ${275 + row * 37 - scale * 170}) scale(${scale})`}
                />
              )
            })}
          </g>
        ))}
        <path d="M0 260Q200 238 590 280 T1440 242V320H0Z" fill="#c5deea" />
        <path d="M0 275 Q265 325 580 280 T1440 276V320H0Z" fill="#e8f1f5" />
      </svg>
    </div>
  )
}
function Password({ value, set, creating = false }) {
  const [visible, toggle] = useState(false)
  return (
    <div className="password">
      <LockKeyhole size={17} />
      <input
        required
        autoComplete={creating ? 'new-password' : 'current-password'}
        type={visible ? 'text' : 'password'}
        maxLength={128}
        value={value}
        aria-label="管理密码"
        placeholder={creating ? '设置管理密码' : '输入管理密码'}
        onChange={(e) => set(e.target.value)}
      />
      <button
        type="button"
        aria-label={visible ? '隐藏密码' : '显示密码'}
        onClick={() => toggle(!visible)}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}
function NameField({ value, set, disabled = false }) {
  return (
    <label className="tree-name-field">
      <strong>圣诞树名称（选填）</strong>
      <input value={value} disabled={disabled} placeholder="例如：小风的圣诞树"
        onChange={(e) => set(Array.from(e.target.value).slice(0, treeNameLimit).join(''))} />
      <small>最多 {treeNameLimit} 个字，留空显示“圣诞树”。</small>
    </label>
  )
}
function useAction() {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  async function run(fn) {
    if (busy) return
    setBusy(true)
    fail('')
    try {
      await fn()
    } catch (e) {
      fail(e.message)
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    run,
    error: error && (
      <p role="alert" className="error">
        {error}
      </p>
    ),
  }
}
const colors = {
  leafColor: ['#197758', '#498b66', '#126160', '#416d89', '#7c709e', '#d88c9b'],
  trunkColor: ['#885039', '#b37646', '#704032', '#462e28', '#967f6b'],
}
function Settings({ c, change }) {
  const [tab, select] = useState(0)
  const field = (key, label) => (
    <div className="field">
      <strong>{label}</strong>
      <div className={'options ' + key}>
        {Object.entries(choices[key]).map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={c[key] === v}
            onClick={() => change({ ...c, [key]: v })}
          >
            {key === 'shape' && (
              <svg width="52" height="54" viewBox="-260 0 520 520">
                <Pine c={{ ...defaults, shape: v, leafColor: c.leafColor }} mini />
              </svg>
            )}
            {key === 'topper' && v !== 'none' && <Icon type={v} />}
            {text}
          </button>
        ))}
      </div>
    </div>
  )
  const slider = (key, label) => (
    <label className="slider">
      {label}
      <input
        type="range"
        min={ranges[key][0]}
        max={ranges[key][1]}
        value={c[key]}
        onChange={(e) => change({ ...c, [key]: Number(e.target.value) })}
      />
      <span>
        {c[key]}
        {key === 'leafWidth' ? '%' : 'px'}
      </span>
    </label>
  )
  const palette = (key, label) => (
    <div className="field">
      <strong>{label}</strong>
      <div className="colors">
        {colors[key].map((v) => (
          <button
            key={v}
            type="button"
            aria-label={label + v}
            aria-pressed={c[key] === v}
            style={{ background: v }}
            onClick={() => change({ ...c, [key]: v })}
          >
            {c[key] === v && <Check size={15} strokeWidth={3} />}
          </button>
        ))}
        <label
          className="picker"
          style={colors[key].includes(c[key]) ? {} : { background: c[key] }}
        >
          <Palette size={17} />
          <input
            aria-label={'自定义' + label}
            type="color"
            value={c[key]}
            onChange={(e) => change({ ...c, [key]: e.target.value })}
          />
        </label>
      </div>
    </div>
  )
  return (
    <>
      <div className="tabs">
        {['树冠', '树干', '装饰'].map((v, i) => {
          const Symbol = [TreePine, PenLine, Gift][i]
          return (
            <button type="button" key={v} aria-pressed={tab === i} onClick={() => select(i)}>
              <Symbol size={17} />
              {v}
            </button>
          )
        })}
      </div>
      <div className="settings">
        {tab === 0 ? (
          <>
            {field('shape', '圣诞树造型')}
            {field('leafShape', '树叶形状')}
            {palette('leafColor', '树叶底色')}
            <LeafPainter c={c} change={change} />
            {slider('leafWidth', '树冠宽度')}
          </>
        ) : tab === 1 ? (
          <>
            {palette('trunkColor', '树干颜色')}
            {slider('trunkWidth', '树干宽度')}
            {slider('trunkLength', '树干长度')}
          </>
        ) : (
          <>
            {field('topper', '树顶装饰')}
            {field('ground', '地面装饰')}
          </>
        )}
      </div>
    </>
  )
}
function Create() {
  const [c, change] = useState(defaults),
    [name, setName] = useState(''),
    [password, set] = useState('')
  const { busy, run, error } = useAction()
  function plant(e) {
    e.preventDefault()
    run(async () => {
      const { treeId } = await api('tree', { treeConfig: { ...c, name }, password })
      location.assign(`/tree/${treeId}#created`)
    })
  }
  function shuffle() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)]
    change({
      ...c,
      shape: pick(Object.keys(choices.shape)),
      leafShape: pick(Object.keys(choices.leafShape)),
      leafColor: pick(colors.leafColor),
      ground: pick(['snowman', 'gifts', 'snow']),
      topper: pick(['star', 'bow', 'bell']),
    })
  }
  return (
    <main>
      <section className="scene">
        <h1>种一棵圣诞树</h1>
        <p>挂上好友的祝福，点亮你的圣诞夜</p>
        <Tree c={c} />
        <div className="tools">
          <button onClick={shuffle}>
            <Shuffle size={15} />
            随机搭配
          </button>
          <button onClick={() => change(defaults)}>
            <RotateCcw size={15} />
            重置
          </button>
        </div>
      </section>
      <form className="card" onSubmit={plant}>
        <h2>
          <Star size={19} fill="#f1c060" color="#cb8834" />
          装扮你的树
        </h2>
        <NameField value={name} set={setName} disabled={busy} />
        <Settings c={c} change={change} />
        <div className="bottom">
          <Password value={password} set={set} creating />
          <small className="warn">
            <Info size={14} />
            忘记密码将无法管理
          </small>
          <LegalLinks />
          {error}
          <button className="primary" disabled={busy || !password.trim()}>
            {busy ? '正在种下…' : '种下圣诞树'}
            <ArrowRight size={19} />
          </button>
        </div>
      </form>
    </main>
  )
}
function useCopy(text) {
  const [state, set] = useState('')
  useEffect(() => {
    if (state !== 'done') return
    const timer = setTimeout(() => set(''), 3000)
    return () => clearTimeout(timer)
  }, [state])
  async function copy() {
    try {
      await copyText(text)
      set('done')
    } catch {
      set('manual')
    }
  }
  return [state, copy]
}
function Share() {
  const url = location.origin + treePath
  const [state, copy] = useCopy(invite(url))
  return (
    <div className="share">
      <button className="light" onClick={copy}>
        {state === 'done' ? (
          <>
            <Check size={17} />
            邀请语已复制
          </>
        ) : (
          <>
            <Copy size={16} />
            一键复制邀请语
          </>
        )}
      </button>
      <details open={state === 'manual' || location.hash === '#created'}>
        <summary>分享链接</summary>
        <textarea
          aria-label="分享链接"
          readOnly
          value={state === 'manual' ? invite(url) : url}
          onFocus={(e) => e.target.select()}
        />
        {state === 'manual' && <small>请选中上方邀请语，手动复制。</small>}
      </details>
    </div>
  )
}
const templates = ['圣诞快乐，万事胜意！', '愿你岁岁平安，闪闪发光 ✨', '新的一年，也要常见面呀！']
function ReviewReminder() {
  const text = reviewReminder(location.origin, id)
  const [state, copy] = useCopy(text)
  return (
    <div className="reminder">
      <button type="button" className="primary" onClick={copy} aria-live="polite">
        {state === 'done' ? <Check size={17} /> : <Copy size={17} />}
        {state === 'done' ? '已复制，发给树主人吧' : '一键复制审核提醒'}
      </button>
      {state === 'manual' ? (
        <>
          <small role="status">浏览器未允许自动复制，请手动复制下方提醒。</small>
          <textarea
            aria-label="审核提醒"
            readOnly
            value={text}
            onFocus={(e) => e.target.select()}
          />
        </>
      ) : (
        <small>提醒中附有这棵树的审核链接，复制后发给树主人即可。</small>
      )}
    </div>
  )
}
function Compose() {
  const [text, write] = useState(''),
    [authorName, setAuthorName] = useState(''),
    [type, select] = useState('star'),
    [image, paint] = useState(null),
    [sent, done] = useState(false)
  const { busy, error, run } = useAction()
  const ready = type !== 'custom' || !!image
  const authorNameValid = Array.from(authorName.trim()).length <= messageAuthorNameLimit
  function send(content) {
    run(async () => {
      await api(`tree/${id}/messages`, {
        ornamentType: type,
        customImageData: image,
        content,
        authorName,
      })
      write('')
      setAuthorName('')
      paint(null)
      select('star')
      done(true)
    })
  }
  if (sent)
    return (
      <aside className="card success">
        <Icon type="letter" size={60} />
        <h2>祝福已寄出</h2>
        <p>树主人审核通过后，挂件就会出现在树上。</p>
        <ReviewReminder />
        <button className="link" onClick={() => done(false)}>
          再写一条
        </button>
      </aside>
    )
  return (
    <section className="card compose">
      <h2>
        <Mail size={20} />
        挂一份祝福
      </h2>
      <LegalLinks />
      <strong>选择留言挂件</strong>
      <div className="options ornaments">
        {Object.entries(ornaments).map(([v, label]) => (
          <button
            key={v}
            aria-pressed={type === v}
            onClick={() => {
              if (v !== type) {
                select(v)
                paint(null)
              }
            }}
          >
            {v === 'custom' ? <PenLine size={25} /> : <Icon type={v} />}
            {label}
          </button>
        ))}
      </div>
      {type === 'custom' && <Doodle onChange={paint} />}
      <label className="author-name-field" htmlFor="author-name">
        <strong>留言署名（选填）</strong>
        <input
          id="author-name"
          value={authorName}
          placeholder="例如：小风"
          disabled={busy}
          aria-invalid={!authorNameValid}
          onChange={(e) => setAuthorName(e.target.value)}
        />
        <small className={!authorNameValid ? 'author-name-error' : ''}>
          {Array.from(authorName.trim()).length} / {messageAuthorNameLimit}，留空显示“匿名好友”
          {!authorNameValid && '，请缩短署名后再提交'}
        </small>
      </label>
      <strong>一键发送祝福</strong>
      <div className="templates">
        {templates.map((t) => (
          <button disabled={busy || !ready || !authorNameValid} key={t} onClick={() => send(t)}>
            {t}
            <Send size={14} />
          </button>
        ))}
      </div>
      <label htmlFor="wish">
        <strong>或写下你的留言</strong>
      </label>
      <div className="wish">
        <textarea
          id="wish"
          placeholder="想对树主人说些什么？"
          value={text}
          onChange={(e) => write(Array.from(e.target.value).slice(0, 200).join(''))}
        />
        <small>{Array.from(text).length} / 200</small>
      </div>
      <small className="warn">
        <Info size={14} />
        署名和留言会一起审核，通过后公开；无需填写真实姓名。
      </small>
      {error}
      <button
        className="primary"
        disabled={!ready || busy || !text.trim() || !authorNameValid}
        onClick={() => send(text)}
      >
        <Send size={17} />
        提交留言
      </button>
    </section>
  )
}
function Admin({ onChanged, treeName }) {
  const [password, set] = useState(''),
    [items, update] = useState(null),
    [status, setStatus] = useState('pending'),
    [deleting, setDeleting] = useState(null),
    [name, setName] = useState(treeName || ''),
    [saved, setSaved] = useState(false)
  const { run, busy, error } = useAction()
  useEffect(() => { setName(treeName || '') }, [treeName])
  function rename(e) {
    e.preventDefault()
    setSaved(false)
    run(async () => {
      const data = await api(`tree/${id}/name`, { password, name })
      setName(data.name)
      setSaved(true)
      onChanged()
    })
  }
  function load(e) {
    e.preventDefault()
    run(async () => update((await api(`tree/${id}/manage`, { password })).messages))
  }
  function review(mid, status) {
    run(async () => {
      await api(`message/${mid}/review`, { password, status })
      update(items.map((m) => m.id === mid ? { ...m, status } : m))
      onChanged()
    })
  }
  function remove(mid) {
    run(async () => {
      await api(`message/${mid}/delete`, { password })
      update(items.filter((m) => m.id !== mid))
      setDeleting(null)
      onChanged()
    })
  }
  const visible = items?.filter((m) => m.status === status) || []
  if (!items)
    return (
      <form className="card login" onSubmit={load}>
        <h2>
          <LockKeyhole size={21} />
          树主人登录
        </h2>
        <p>输入种树时设置的密码，修改树名、审核或删除自己树下的留言。</p>
        <Password value={password} set={set} />
        {error}
        <button className="primary" disabled={busy || !password.trim()}>
          进入管理页
          <ArrowRight size={17} />
        </button>
      </form>
    )
  return (
    <section className="card inbox">
      <form className="rename-tree" onSubmit={rename}>
        <h2>圣诞树设置</h2>
        <NameField value={name} set={(value) => { setName(value); setSaved(false) }} disabled={busy} />
        <button className="light" disabled={busy}>保存名称</button>
        {saved && <p role="status">名称已保存。</p>}
      </form>
      <div className="row">
        <h2>
          留言管理 <b>{visible.length}</b>
        </h2>
        <button className="link" disabled={busy} onClick={load}>
          <RefreshCw size={15} />
          刷新
        </button>
      </div>
      <div className="options owner-status-tabs">
        {Object.entries({ pending: '待审核', approved: '已公开', rejected: '已拒绝' }).map(([value, label]) => (
          <button key={value} aria-pressed={status === value} disabled={busy}
            onClick={() => { setStatus(value); setDeleting(null) }}>
            {label} · {items.filter((m) => m.status === value).length}
          </button>
        ))}
      </div>
      {error}
      <div className="reviews">
        {visible.length === 0 ? (
          <p>这个列表暂时没有留言。</p>
        ) : (
          visible.map((m) => (
            <article key={m.id}>
              <div className="row">
                <Icon type={m.ornamentType} image={m.customImageData} size={48} />
                <small>{new Date(m.createdAt).toLocaleString()}</small>
              </div>
              <p>{m.content}</p>
              <small className="message-author">来自：{displayMessageAuthorName(m)}</small>
              <div className="options">
                {(m.status === 'pending' ? ['rejected', 'approved'] : []).map((s) => (
                  <button key={s} disabled={busy} onClick={() => review(m.id, s)}>
                    {s === 'approved' ? (
                      <>
                        <Check size={15} />
                        通过
                      </>
                    ) : (
                      <>
                        <X size={15} />
                        拒绝
                      </>
                    )}
                  </button>
                ))}
                <button className="danger" disabled={busy} onClick={() => setDeleting(m.id)}>删除留言</button>
              </div>
              {deleting === m.id && <div className="delete-confirmation" role="alert">
                <p>确认永久删除这条留言？此操作无法恢复。</p>
                <div className="options">
                  <button className="danger" disabled={busy} onClick={() => remove(m.id)}>确认永久删除</button>
                  <button disabled={busy} onClick={() => setDeleting(null)}>取消</button>
                </div>
              </div>}
            </article>
          ))
        )}
      </div>
      <button
        className="link"
        disabled={busy}
        onClick={() => {
          set('')
          update(null)
          setDeleting(null)
          setStatus('pending')
          setSaved(false)
        }}
      >
        <LogOut size={15} />
        退出管理
      </button>
    </section>
  )
}
function Visit() {
  const [data, set] = useState(null),
    [error, fail] = useState(''),
    [revision, setRevision] = useState(0)
  useEffect(() => {
    const load = () =>
      api('tree/' + id)
        .then((value) => {
          set(value)
          fail('')
        })
        .catch((e) => {
          set(null)
          fail(e.message)
        })
    load()
    window.addEventListener('focus', load)
    window.addEventListener('pageshow', load)
    return () => {
      window.removeEventListener('focus', load)
      window.removeEventListener('pageshow', load)
    }
  }, [revision])
  if (!data)
    return (
      <main className="loading">
        {error ? (
          <div>
            {error}
            <p>
              <a href="/">返回首页</a>
            </p>
          </div>
        ) : (
          '正在点亮圣诞树…'
        )}
      </main>
    )
  const admin = route === 'admin'
  return (
    <main>
      <section className="scene">
        <h1>
          {displayTreeName(data.treeConfig)}
        </h1>
        <p>{admin ? '树主人管理 · 挑选想挂在树上的祝福' : location.hash === '#created' ? '圣诞树种好啦！把它分享给想念的人' : '把这棵树分享给想念的人'}</p>
        <Tree c={data.treeConfig} messages={data.messages} publicView={!admin} />
        {!admin && <Share />}
      </section>
      {admin ? <Admin treeName={data.treeConfig.name} onChanged={() => setRevision((value) => value + 1)} /> : <Compose />}
    </main>
  )
}
function App() {
  return (
    <>
      <Night />
      <header>
        <div className="header-left">
          <a href="/" className="plant-link"><TreePine size={17} />我也要种树</a>
        <a href="/" className="brand">
          <span>
            <TreePine size={26} fill="#f9edcf" />
          </span>
          <div className="brand-name">
            灵光圣诞树
            <small lang="en">Sparkling Christmas Tree</small>
          </div>
        </a>
        </div>
        {route ? (
          <a className="nav" href={route === 'admin' ? treePath : '/admin/' + id}>
            {route === 'admin' ? (
              <>
                <ChevronLeft size={16} />
                返回圣诞树
              </>
            ) : (
              <>
                <LockKeyhole size={15} />
                树主人管理
              </>
            )}
          </a>
        ) : (
          <span className="stamp">NORTH POLE · 12 / 25</span>
        )}
      </header>
      {siteAdmin ? <SiteAdmin /> : route ? <Visit /> : <Create />}
      <footer className="site-footer">
        <LegalLinks />
      </footer>
      <ConsentGate />
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
