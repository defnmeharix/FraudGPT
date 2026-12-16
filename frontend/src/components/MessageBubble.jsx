import { Bot, Copy, UserRound } from 'lucide-react'

export default function MessageBubble({ message }) {
  const role = String(message.role || '').toLowerCase()
  const isUser = role === 'user'
  const content = message.content ?? message.text ?? ''

  return (
    <div className={`message ${isUser ? 'message-user' : 'message-assistant'}`}>
      <div className={`message-avatar ${isUser ? 'user-avatar' : 'ai-avatar'}`}>
        {isUser ? <UserRound size={16} /> : <Bot size={17} />}
      </div>
      <div className="message-content">
        <div className="message-author">{isUser ? 'You' : 'FraudGPT'}</div>
        <div className="message-text">{content}</div>
        {!isUser && content && (
          <button className="copy-btn" onClick={() => navigator.clipboard?.writeText(content)} title="Copy response">
            <Copy size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
