import { Bot, Check, Copy, UserRound, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import MarkdownText from './MarkdownText'

export default function MessageBubble({
  message,
  language = 'ta-IN',
  voiceName = '',
  autoSpeak = false,
}) {
  const [copied, setCopied] = useState(false)
  const role = String(message.role || '').toLowerCase()
  const isUser = role === 'user'
  const content = message.content ?? message.text ?? ''

  const copyText = () => {
    navigator.clipboard?.writeText(content)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  const speak = () => {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(content)
    utterance.lang = language === 'ta-IN' ? 'ta-IN' : 'en-US'
    const voices = window.speechSynthesis.getVoices()
    const selected = voices.find((voice) => voice.name === voiceName
      && voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2)))
      || voices.find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2)))
    if (selected) utterance.voice = selected
    window.speechSynthesis.speak(utterance)
  }

  useEffect(() => {
    if (autoSpeak && !isUser && content) speak()
  }, [autoSpeak, isUser, content, language, voiceName])

  return (
    <div className={`message ${isUser ? 'message-user' : 'message-assistant'}`}>
      <div className={`message-avatar ${isUser ? 'user-avatar' : 'ai-avatar'}`}>
        {isUser ? <UserRound size={16} /> : <Bot size={17} />}
      </div>
      <div className="message-content">
        <div className="message-author">{isUser ? 'You' : 'FraudGPT'}</div>
        {isUser ? (
          <div className="message-text">{content}</div>
        ) : (
          <div className="message-text message-markdown">
            <MarkdownText content={content} />
          </div>
        )}
        {!isUser && content && (
          <div className="message-tools">
            <button
              className="copy-btn"
              onClick={copyText}
              title={copied ? 'Copied' : 'Copy response'}
              aria-label="Copy response"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
            <button
              className="copy-btn"
              onClick={speak}
              title="Read response aloud using the device or browser voice"
              aria-label="Read response aloud"
              disabled={!window.speechSynthesis || !window.SpeechSynthesisUtterance}
            >
              <Volume2 size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
