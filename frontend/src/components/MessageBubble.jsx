import { Bot, Check, Copy, Square, UserRound, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import MarkdownText from './MarkdownText'

const TAMIL_SCRIPT_PATTERN = /[\u0B80-\u0BFF]/

function toSpeechText(markdown) {
  return String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/^[#>*_~-]+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function findBestVoice(voices, targetLang, preferredName) {
  const prefix = targetLang.slice(0, 2).toLowerCase()
  const exactPreferred = preferredName
    ? voices.find((voice) => voice.name === preferredName
      && voice.lang.toLowerCase().startsWith(prefix))
    : null
  if (exactPreferred) return exactPreferred
  const exactLang = voices.find((voice) => voice.lang.toLowerCase() === targetLang.toLowerCase())
  if (exactLang) return exactLang
  return voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) || null
}

export default function MessageBubble({
  message,
  language = 'ta-IN',
  voiceName = '',
  autoSpeak = false,
  isStreaming = false,
}) {
  const [copied, setCopied] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [speechHint, setSpeechHint] = useState('')
  const autoSpokenRef = useRef(false)
  const role = String(message.role || '').toLowerCase()
  const isUser = role === 'user'
  const content = message.content ?? message.text ?? ''
  const speechSupported = typeof window !== 'undefined'
    && Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance)

  const copyText = () => {
    navigator.clipboard?.writeText(content)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }

  const speak = () => {
    if (!speechSupported) return
    setSpeechHint('')
    const text = toSpeechText(content)
    if (!text) return
    window.speechSynthesis.cancel()

    const useTamil = TAMIL_SCRIPT_PATTERN.test(text) || language === 'ta-IN'
    const targetLang = useTamil ? 'ta-IN' : 'en-US'

    const startUtterance = () => {
      const voices = window.speechSynthesis.getVoices()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = targetLang
      const selected = findBestVoice(voices, targetLang, voiceName)
      if (selected) {
        utterance.voice = selected
      } else if (useTamil) {
        setSpeechHint('No Tamil (ta-IN) voice installed on this device. On macOS, add a Tamil voice in System Settings → Accessibility → Spoken Content, or try Chrome.')
      }
      utterance.onstart = () => setSpeaking(true)
      utterance.onend = () => setSpeaking(false)
      utterance.onerror = () => setSpeaking(false)
      window.speechSynthesis.speak(utterance)
    }

    if (window.speechSynthesis.getVoices().length === 0) {
      let started = false
      const runOnce = () => {
        if (started) return
        started = true
        window.speechSynthesis.removeEventListener('voiceschanged', runOnce)
        startUtterance()
      }
      window.speechSynthesis.addEventListener('voiceschanged', runOnce)
      window.setTimeout(runOnce, 400)
    } else {
      startUtterance()
    }
  }

  useEffect(() => {
    if (autoSpeak && !isStreaming && !isUser && content && !autoSpokenRef.current) {
      autoSpokenRef.current = true
      speak()
    }
  }, [autoSpeak, isStreaming, isUser, content, language, voiceName])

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
              onClick={speaking ? stopSpeaking : speak}
              title={speaking ? 'Stop speaking' : 'Read response aloud (supports Tamil & English)'}
              aria-label={speaking ? 'Stop speaking' : 'Read response aloud'}
              disabled={!speechSupported}
            >
              {speaking ? <Square size={12} fill="currentColor" /> : <Volume2 size={14} />}
            </button>
          </div>
        )}
        {speechHint && <p className="speech-hint" role="status">{speechHint}</p>}
      </div>
    </div>
  )
}
