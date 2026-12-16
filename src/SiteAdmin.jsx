import { useState } from 'react'
import { api } from './api'
import { Icon } from './Tree'
import { displayMessageAuthorName } from '../shared/treeConfig'

const statuses = { pending: '待审核', approved: '已公开', rejected: '已拒绝' }

export default function SiteAdmin() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [session, setSession] = useState(null)
  const [trees, setTrees] = useState([])
  const [cursor, setCursor] = useState('0')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  async function run(action) {
    setBusy(true)
    setError('')
    try { await action() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  function logout() {
    setSession(null)
    setPassword('')
    setTrees([])
    setSelected(null)
    setMessages([])
    setConfirmation(null)
    setError('')
  }
  async function request(path, data = {}) {
    if (Date.now() >= session.expiresAt) {
      logout()
      throw new Error('管理员登录已过期，请重新登录')
    }
    return api('site-admin/' + path, { ...data, token: session.token })
  }
  async function loadTrees(next = '0', append = false) {
    const page = await request('trees', { cursor: next })
    setTrees((current) => [...new Map((append ? [...current, ...page.trees] : page.trees)
      .map((tree) => [tree.id, tree])).values()])
    setCursor(page.cursor)
  }
  async function login(e) {
    e.preventDefault()
    run(async () => {
      const value = await api('site-admin/login', { username, password })
      const page = await api('site-admin/trees', { token: value.token })
      setSession(value)
      setPassword('')
      setTrees(page.trees)
      setCursor(page.cursor)
    })
  }
  async function openTree(id) {
    const data = await request(`tree/${encodeURIComponent(id)}/messages`)
    setSelected(data.tree)
    setMessages(data.messages)
    setConfirmation(null)
  }
  async function remove() {
    const target = confirmation
    await request(`${target.type}/${encodeURIComponent(target.id)}/delete`)
    if (target.type === 'tree') {
      setTrees((current) => current.filter((tree) => tree.id !== target.id))
      setSelected(null)
      setMessages([])
    } else {
      setMessages((current) => current.filter((m) => m.id !== target.id))
    }
    setConfirmation(null)
  }

  if (!session) return (
    <main className="site-admin-layout">
      <form className="card login" onSubmit={login}>
        <h1>网站管理员登录</h1>
        <label htmlFor="site-admin-username">用户名</label>
        <input id="site-admin-username" autoComplete="username" value={username}
          maxLength={256} onChange={(e) => setUsername(e.target.value)} required />
        <label htmlFor="site-admin-password">密码</label>
        <input id="site-admin-password" type="password" autoComplete="current-password"
          value={password} maxLength={1024} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy || !username || !password}>
          {busy ? '正在登录…' : '登录管理后台'}
        </button>
      </form>
    </main>
  )

  return (
    <main className="site-admin-layout">
      <section className="card site-admin-panel">
        <div className="row"><h1>网站内容管理</h1>
          <button className="link" disabled={busy} onClick={logout}>退出登录</button></div>
        <p>可查看所有状态的留言。删除不可恢复，删除整棵树会同时删除该树下的全部留言。</p>
        <form className="admin-search" onSubmit={(e) => {
          e.preventDefault()
          run(() => openTree(query.trim()))
        }}>
          <label htmlFor="tree-search">按树 ID 查找</label>
          <input id="tree-search" value={query} onChange={(e) => setQuery(e.target.value)} required />
          <button disabled={busy || !query.trim()}>查看这棵树</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row"><h2>圣诞树列表</h2>
          <button disabled={busy} onClick={() => run(() => loadTrees())}>刷新列表</button></div>
        <div className="admin-tree-list">
          {trees.map((tree) => <div className="admin-tree-row" key={tree.id}>
            <div><code>{tree.id}</code><small>{new Date(tree.createdAt).toLocaleString()}</small></div>
            <button disabled={busy} onClick={() => run(() => openTree(tree.id))}>管理</button>
          </div>)}
          {!trees.length && <p>本页没有圣诞树。</p>}
        </div>
        {cursor !== '0' && <button disabled={busy} onClick={() => run(() => loadTrees(cursor, true))}>
          加载下一页
        </button>}
        {selected && <section className="admin-selected">
          <h2>当前圣诞树</h2><code>{selected.id}</code>
          <div className="options">
            <a href={`/tree/${selected.id}`} target="_blank" rel="noreferrer">打开公开页</a>
            <button disabled={busy} onClick={() => run(() => openTree(selected.id))}>刷新留言</button>
            <button className="danger" disabled={busy}
              onClick={() => setConfirmation({ type: 'tree', id: selected.id })}>删除整棵树</button>
          </div>
          <h3>全部留言 · {messages.length}</h3>
          <div className="reviews">
            {messages.map((m) => <article key={m.id}>
              <div className="row"><Icon type={m.ornamentType} image={m.customImageData} size={40} />
                <span>{statuses[m.status]}</span></div>
              <p>{m.content}</p><small className="message-author">来自：{displayMessageAuthorName(m)}</small><small>{new Date(m.createdAt).toLocaleString()}</small>
              <button className="danger" disabled={busy}
                onClick={() => setConfirmation({ type: 'message', id: m.id })}>删除留言</button>
            </article>)}
            {!messages.length && <p>这棵树还没有留言。</p>}
          </div>
        </section>}
        {confirmation && <div className="delete-confirmation" role="alert">
          <p>{confirmation.type === 'tree'
            ? '确认永久删除这棵树及其全部留言？此操作无法恢复。'
            : '确认永久删除这条留言？此操作无法恢复。'}</p>
          <div className="options">
            <button className="danger" disabled={busy} onClick={() => run(remove)}>确认永久删除</button>
            <button disabled={busy} onClick={() => setConfirmation(null)}>取消</button>
          </div>
        </div>}
      </section>
    </main>
  )
}
