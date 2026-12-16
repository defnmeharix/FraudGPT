import { useRef, useState } from 'react'
import { ArrowUp, Paperclip } from 'lucide-react'

export default function ChatInput({ onSend, busy, model }) {
  const [value, setValue] = useState('')
  const textarea = useRef(null)

  const submit = () => {
    const text = value.trim()
    if (!text || busy) return
    onSend(text)
    setValue('')
    if (textarea.current) textarea.current.style.height = 'auto'
  }

  return (
    <div className="composer-wrap">
      <div className="composer">
        <textarea
          ref={textarea}
          rows="1"
          value={value}
          placeholder="Message FraudGPT…"
          onChange={(event) => {
            setValue(event.target.value)
            event.target.style.height = 'auto'
            event.target.style.height = `${Math.min(event.target.scrollHeight, 180)}px`
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              submit()
            }
          }}
        />
        <div className="composer-actions">
          <div className="composer-left">
            <button className="icon-btn subtle" title="Attachments (coming soon)" type="button">
              <Paperclip size={17} />
            </button>
            <span className="model-select-wrap" title="Model configured by the backend">
              <span className="status-dot" />
              <span>{model}</span>
            </span>
          </div>
          <button className="send-btn" onClick={submit} disabled={!value.trim() || busy} aria-label="Send message">
            <ArrowUp size={18} />
          </button>
        </div>
      </div>
      <p className="disclaimer">FraudGPT can make mistakes. Check important information.</p>
    </div>
  )
}
