import { useEffect, useState } from 'react'
import { Menu, Sparkles, Code2, Lightbulb, PenLine, ArrowDown, Wifi, WifiOff } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import ChatInput from '../components/ChatInput'
import MessageBubble from '../components/MessageBubble'
import { chatApi } from '../services/api'

const BACKEND_MODEL = 'qwen3.5:4b'
const suggestions = [
  { icon: Lightbulb, title: 'Explore an idea', text: 'Help me think through a new idea' },
  { icon: Code2, title: 'Write some code', text: 'Help me build a React component' },
  { icon: PenLine, title: 'Write something', text: 'Help me write a clear, thoughtful email' },
]

const normalizeMessages = (items) => (Array.isArray(items) ? items : []).map((message) => ({
  ...message,
  role: String(message.role || '').toLowerCase(),
}))

export default function Workspace() {
  const [chats, setChats] = useState([])
  const [active, setActive] = useState(null)
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [online, setOnline] = useState(false)
  const [error, setError] = useState('')

  const refreshChats = async () => {
    try {
      const { data } = await chatApi.list()
      setChats(Array.isArray(data) ? data : (data.chats ?? []))
      setOnline(true)
    } catch {
      setOnline(false)
    }
  }

  useEffect(() => {
    refreshChats()
  }, [])

  const createChat = async () => {
    setError('')
    try {
      const { data } = await chatApi.create()
      setActive(data)
      setMessages([])
      setChats((current) => [data, ...current.filter((chat) => chat.id !== data.id)])
      setMobileOpen(false)
      setOnline(true)
      return data
    } catch (requestError) {
      setOnline(false)
      setError(requestError.message || 'Unable to create a chat. Check the backend connection.')
      return null
    }
  }

  const selectChat = async (chat) => {
    setError('')
    setActive(chat)
    setMessages([])
    setMobileOpen(false)
    try {
      const { data } = await chatApi.get(chat.id)
      setMessages(normalizeMessages(data))
      setOnline(true)
    } catch (requestError) {
      setError(requestError.message || 'Could not load this conversation.')
      setOnline(false)
    }
  }

  const send = async (content) => {
    if (busy) return
    setError('')

    let chat = active
    if (!chat) {
      chat = await createChat()
      if (!chat) return
    }

    const userMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content,
    }
    const assistantId = `assistant-${Date.now()}`
    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantId, role: 'assistant', content: '' },
    ])
    setBusy(true)

    try {
      await chatApi.stream(
        chat.id,
        { content },
        {
          onToken: (token) => {
            setMessages((current) => current.map((message) =>
              message.id === assistantId
                ? { ...message, content: message.content + token }
                : message
            ))
          },
          onDone: (savedMessage) => {
            if (savedMessage) {
              const finalMessage = { ...savedMessage, role: String(savedMessage.role || 'ASSISTANT').toLowerCase() }
              setMessages((current) => current.map((message) =>
                message.id === assistantId ? finalMessage : message
              ))
            }
          },
        }
      )

      // Fetch the canonical persisted history after the stream finishes.
      const { data } = await chatApi.get(chat.id)
      setMessages(normalizeMessages(data))
      setOnline(true)
      refreshChats()
    } catch (requestError) {
      setError(requestError.message || 'The response could not be generated. Check that Ollama is running.')
      // Preserve any tokens already received; remove only an empty placeholder.
      setMessages((current) => current.filter((message) =>
        message.id !== assistantId || message.content
      ))
    } finally {
      setBusy(false)
    }
  }

  const empty = !active

  return (
    <div className="app-shell">
      <div className={`mobile-scrim ${mobileOpen ? 'visible' : ''}`} onClick={() => setMobileOpen(false)} />
      <div className={`sidebar-holder ${mobileOpen ? 'mobile-open' : ''}`}>
        <Sidebar
          chats={chats}
          activeId={active?.id}
          onNewChat={createChat}
          onSelectChat={selectChat}
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
        />
      </div>
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={19} />
            </button>
            {collapsed && (
              <button className="brand compact-brand" onClick={() => setCollapsed(false)}>
                <span className="brand-mark">;)</span>
              </button>
            )}
            <span className="workspace-label">Personal workspace</span>
            <span className={`connection-pill ${online ? '' : 'offline'}`}>
              {online ? <Wifi size={12} /> : <WifiOff size={12} />}
              {online ? 'Connected' : 'Offline'}
            </span>
          </div>
          <div className="top-model" title="Model configured in backend application.properties">
            <span className="status-dot" />
            {BACKEND_MODEL}
            <ArrowDown size={13} />
          </div>
        </header>

        <section className={`conversation ${empty ? 'conversation-empty' : ''}`}>
          {empty ? (
            <div className="welcome">
              <div className="welcome-symbol"><Sparkles size={23} /></div>
              <div className="eyebrow">YOUR PRIVATE AI WORKSPACE</div>
              <h1>Good to see you.<br /><span>What’s on your mind?</span></h1>
              <p className="welcome-copy">A little help can make a big difference. Start with a question, an idea, or something you want to create.</p>
              <div className="suggestion-grid">
                {suggestions.map(({ icon: Icon, title, text }) => (
                  <button className="suggestion-card" key={title} onClick={() => send(text)} disabled={busy}>
                    <Icon size={18} />
                    <strong>{title}</strong>
                    <span>{text}</span>
                  </button>
                ))}
              </div>
              <div className="local-note"><span className="local-pulse" /><span>Responses are generated by the model configured on your backend.</span></div>
            </div>
          ) : (
            <div className="message-list">
              {messages.map((message, index) => <MessageBubble key={message.id ?? index} message={message} />)}
              {busy && <div className="typing"><span /><span /><span /> FraudGPT is thinking…</div>}
              <div className="scroll-anchor" />
            </div>
          )}
        </section>

        {error && <div className="inline-error" role="alert">{error}<button onClick={() => setError('')}>Dismiss</button></div>}
        <ChatInput onSend={send} busy={busy} model={BACKEND_MODEL} />
      </main>
    </div>
  )
}
