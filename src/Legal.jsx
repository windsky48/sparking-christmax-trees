import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import terms from './legal/terms.txt?raw'
import privacy from './legal/privacy.txt?raw'

const documents = [
  { label: '用户协议', body: terms },
  { label: '隐私政策', body: privacy },
].map(({ label, body }) => {
  const [title, ...paragraphs] = body.trim().split(/\n{2,}/)
  return { label, title, paragraphs }
})

function Paragraph({ text }) {
  if (
    /^(?:\d+\. |我们收集什么$|我们如何使用$|谁能看到什么$|你的选择$|数据保存$|未成年人$)/.test(text)
  ) {
    return <h3>{text}</h3>
  }
  return (
    <p className={text.startsWith('运营者：') ? 'legal-contact' : undefined}>
      {text.split(/(admin@mail\.windsky\.top)/).map((part, i) =>
        i % 2 ? (
          <a key={i} href={`mailto:${part}`}>
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  )
}

const consentKey = 'sparkling-tree-consent-v1'

export function ConsentGate() {
  const dialog = useRef(null)
  const titleId = useId()
  const [docIndex, setDocIndex] = useState(0)
  const [accepted, setAccepted] = useState(() => {
    try {
      return localStorage.getItem(consentKey) === 'accepted'
    } catch {
      return false
    }
  })
  const doc = documents[docIndex]

  useEffect(() => {
    if (!accepted && !dialog.current.open) dialog.current.showModal()
  }, [accepted])

  function agree() {
    try {
      localStorage.setItem(consentKey, 'accepted')
    } catch {
      // Keep the current page usable if browser storage is disabled; the prompt returns next visit.
    }
    dialog.current.close()
    setAccepted(true)
  }

  if (accepted) return null

  return createPortal(
    <dialog
      className="consent-dialog"
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(e) => e.preventDefault()}
    >
      <h1 id={titleId}>继续使用前，请阅读并同意</h1>
      <p className="consent-intro">你可以查看用户协议和隐私政策。同意后即可继续使用。</p>
      <div className="consent-tabs" role="tablist" aria-label="政策文件">
        {documents.map((item, index) => (
          <button
            key={item.label}
            type="button"
            role="tab"
            aria-selected={docIndex === index}
            onClick={() => setDocIndex(index)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <h2>{doc.title}</h2>
      <article key={docIndex} className="consent-article">
        {doc.paragraphs.map((text, i) => <Paragraph key={i} text={text} />)}
      </article>
      <button className="consent-agree" type="button" onClick={agree}>
        同意用户协议和隐私政策并继续
      </button>
    </dialog>,
    document.body,
  )
}

export default function LegalLinks() {
  const titleId = useId()
  const dialog = useRef(null)
  const [doc, setDoc] = useState(null)
  function open(item) {
    setDoc(item)
    dialog.current.showModal()
    dialog.current.scrollTop = 0
  }
  return (
    <div className="legal-links">
      {documents.map((item) => (
        <button type="button" key={item.label} aria-haspopup="dialog" onClick={() => open(item)}>
          {item.label}
        </button>
      ))}
      {createPortal(
        <dialog
          className="legal-dialog"
          ref={dialog}
          aria-labelledby={titleId}
          onClose={() => setDoc(null)}
        >
          <div className="legal-heading">
            <h2 id={titleId}>{doc?.title}</h2>
            <button type="button" aria-label="关闭文档" onClick={() => dialog.current.close()}>
              <X size={20} />
            </button>
          </div>
          <article>
            {doc?.paragraphs.map((text, i) => (
              <Paragraph key={i} text={text} />
            ))}
          </article>
        </dialog>,
        document.body,
      )}
    </div>
  )
}
