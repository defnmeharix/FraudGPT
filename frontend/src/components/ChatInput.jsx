import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Mic, MicOff, Paperclip, Square } from 'lucide-react'

const MIC_GUIDE_SEEN_KEY = 'fraudgpt_mic_guide_seen'

function deniedHelpMessage() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return 'Microphone access is blocked. On iPhone/iPad, tap the Page Menu in the address bar → Website Settings → Microphone → Allow (or check Settings → Safari → Microphone).'
  }
  if (/Android/i.test(ua)) {
    return 'Microphone access is blocked. Tap the site settings/lock icon next to the URL → Permissions → Microphone → Allow, then reload.'
  }
  return 'Microphone access is blocked. Allow Microphone for this site in your browser address bar or System Settings, then reload.'
}

export default function ChatInput({
  onSend,
  onStop,
  onVoiceCommand,
  onUpload,
  onRemoveAttachment,
  attachments = [],
  attachmentUploading = false,
  busy,
  model,
  agentMode = false,
  enabledToolCount = 0,
  language = 'ta-IN',
  handsFree = false,
  voiceName = '',
  showUpload = true,
}) {
  const [value, setValue] = useState('')
  const [listening, setListening] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const [micPermission, setMicPermission] = useState('unknown')
  const [showMicGuide, setShowMicGuide] = useState(false)
  const textarea = useRef(null)
  const fileInputRef = useRef(null)
  const recognition = useRef(null)
  const handsFreeIntent = useRef(false)
  const transcript = useRef('')
  const speechSupported = typeof window !== 'undefined'
    && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  const isSecureContextOk = typeof window === 'undefined' || window.isSecureContext

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return undefined
    let active = true
    let statusRef = null
    navigator.permissions.query({ name: 'microphone' })
      .then((status) => {
        if (!active) return
        statusRef = status
        setMicPermission(status.state)
        status.onchange = () => {
          if (active) setMicPermission(status.state)
        }
      })
      .catch(() => {
        // Safari/older browsers may not support permissions.query('microphone')
      })
    return () => {
      active = false
      if (statusRef) statusRef.onchange = null
    }
  }, [])

  const submit = () => {
    const text = value.trim()
    if (!text || busy) return
    onSend(text)
    setValue('')
    if (textarea.current) textarea.current.style.height = 'auto'
  }

  const requestMicrophoneAccess = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return true
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      setMicPermission('granted')
      try {
        localStorage.setItem(MIC_GUIDE_SEEN_KEY, '1')
      } catch {
        // Ignore storage restrictions
      }
      return true
    } catch (error) {
      const name = error?.name || ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermission('denied')
        setSpeechError(deniedHelpMessage())
      } else if (name === 'NotFoundError') {
        setSpeechError('No microphone was found on this device.')
      } else {
        setSpeechError('Could not access the microphone. Check browser permissions and try again.')
      }
      return false
    }
  }

  const beginRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setSpeechError('Voice input is not supported in this browser. Open FraudGPT in Chrome or Safari.')
      return
    }

    setSpeechError('')
    setShowMicGuide(false)
    handsFreeIntent.current = handsFree
    transcript.current = ''
    const instance = new SpeechRecognition()
    instance.lang = language === 'ta-IN' ? 'ta-IN' : 'en-US'
    instance.continuous = handsFree
    instance.interimResults = false
    instance.maxAlternatives = 1
    instance.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        if (event.results[index].isFinal) {
          transcript.current += ` ${event.results[index][0].transcript}`
        }
      }
    }
    instance.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicPermission('denied')
        setSpeechError(deniedHelpMessage())
      } else if (event.error === 'audio-capture') {
        setSpeechError('No working microphone was detected on this device.')
      } else if (event.error === 'network') {
        setSpeechError('Browser speech service could not be reached. Check your internet connection.')
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setSpeechError(`Speech recognition failed: ${event.error}.`)
      }
    }
    instance.onend = () => {
      setListening(false)
      recognition.current = null
      const spokenText = transcript.current.trim()
      if (!spokenText) {
        if (handsFreeIntent.current && !busy) {
          window.setTimeout(() => beginRecognition(), 500)
        }
        return
      }

      if ([
        'stop listening',
        'கேட்பதை நிறுத்து',
        'கேட்காமல் இரு',
      ].includes(spokenText.toLowerCase().trim())) {
        handsFreeIntent.current = false
      }
      if (onVoiceCommand?.(spokenText)) return
      if (agentMode) {
        setValue('')
        onSend(spokenText)
      } else {
        setValue((current) => [current.trim(), spokenText].filter(Boolean).join(' '))
      }
      if (handsFreeIntent.current && !busy) {
        window.setTimeout(() => beginRecognition(), 250)
      }
    }

    recognition.current = instance
    try {
      instance.start()
      setListening(true)
    } catch (error) {
      recognition.current = null
      setSpeechError(error.message || 'Could not start speech recognition.')
      setListening(false)
    }
  }

  const handleMicClick = async () => {
    if (listening) {
      handsFreeIntent.current = false
      recognition.current?.stop()
      return
    }
    setSpeechError('')
    if (!isSecureContextOk) {
      setSpeechError('Voice commands require HTTPS. Open FraudGPT from the secure Tailscale URL.')
      return
    }
    if (!speechSupported) {
      setSpeechError('Voice input is not supported in this browser. Please open FraudGPT in Chrome or Safari.')
      return
    }

    let seenGuide = false
    try {
      seenGuide = localStorage.getItem(MIC_GUIDE_SEEN_KEY) === '1'
    } catch {
      seenGuide = false
    }

    if (micPermission === 'denied') {
      setSpeechError(deniedHelpMessage())
      return
    }

    if (micPermission !== 'granted' && !seenGuide) {
      setShowMicGuide(true)
      return
    }

    const ok = await requestMicrophoneAccess()
    if (ok) beginRecognition()
  }

  const allowAndStartVoice = async () => {
    setShowMicGuide(false)
    const ok = await requestMicrophoneAccess()
    if (ok) beginRecognition()
  }

  useEffect(() => () => {
    if (recognition.current) {
      recognition.current.onend = null
      recognition.current.stop()
    }
  }, [])

  return (
    <div className="composer-wrap">
      {showMicGuide && (
        <div className="voice-guide" role="dialog" aria-label="Microphone permission guide">
          <div>
            <strong>Allow microphone access for voice commands</strong>
            <p>
              Tap <b>Enable &amp; Allow</b> below, then choose <b>Allow</b> when your browser asks for microphone access.
              This works for Tamil (ta-IN) and English voice commands.
            </p>
          </div>
          <div className="voice-guide-actions">
            <button type="button" className="voice-guide-cancel" onClick={() => setShowMicGuide(false)}>
              Not now
            </button>
            <button type="button" className="voice-guide-allow" onClick={allowAndStartVoice}>
              Enable &amp; Allow
            </button>
          </div>
        </div>
      )}
      {listening && (
        <div className="voice-listening-pill" role="status">
          <span className="voice-pulse" />
          Listening ({language === 'ta-IN' ? 'Tamil' : 'English'})… tap mic to stop
        </div>
      )}
      {attachmentUploading && (
        <div className="voice-listening-pill uploading-pill" role="status">
          Uploading and reading document…
        </div>
      )}
      <div className="composer">
        {attachments.length > 0 && (
          <div className="attachment-chips" aria-label="Pending attachments">
            {attachments.map((attachment) => (
              <div
                className="attachment-chip"
                key={attachment.id}
                title={attachment.preview || attachment.name}
              >
                <Paperclip size={12} />
                <span>{attachment.name}</span>
                <button
                  type="button"
                  className="attachment-remove"
                  aria-label={`Remove ${attachment.name}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    onRemoveAttachment?.(attachment)
                  }}
                >×</button>
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={textarea}
          rows="1"
          value={value}
          placeholder={agentMode ? 'Describe a task to plan…' : 'Message FraudGPT…'}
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
            {showUpload && (
              <>
                <button
                  className="icon-btn subtle"
                  title="Upload or drop PDF, DOCX, ZIP, text & code (max 50 MB)"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={attachmentUploading || busy}
                  aria-label="Upload document"
                >
                  <Paperclip size={17} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.zip,.txt,.md,.markdown,.csv,.tsv,.json,.xml,.html,.htm,.log,.yaml,.yml,.ini,.cfg,.properties,.toml,.java,.js,.jsx,.mjs,.cjs,.ts,.tsx,.py,.css,.scss,.sql,.sh,.zsh,.c,.cpp,.h,.go,.rs,.kt,.swift,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/zip,text/plain,text/markdown,text/csv,application/json,application/xml,text/html"
                  hidden
                  onChange={(event) => {
                    const files = Array.from(event.target.files || [])
                    event.target.value = ''
                    if (files.length) onUpload?.(files)
                  }}
                />
              </>
            )}
            <button
              className={`icon-btn voice-btn ${listening ? 'listening' : ''}`}
              type="button"
              onClick={handleMicClick}
              disabled={busy && !listening}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              aria-pressed={listening}
              title={speechSupported
                ? 'Voice input · approve microphone access on first use'
                : 'Speech recognition requires Chrome or Safari'}
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
            <span
              className="model-select-wrap"
              title={agentMode
                ? (enabledToolCount > 0
                  ? `${enabledToolCount} tool(s) enabled · approval required before execution`
                  : 'Planning only; enable tools in Settings')
                : 'Model configured by the backend'}
            >
              <span className="status-dot" />
              <span>
                {agentMode
                  ? (enabledToolCount > 0
                    ? `${enabledToolCount} tool${enabledToolCount === 1 ? '' : 's'} enabled · approval required`
                    : 'Planning only · no tools enabled')
                  : model}
              </span>
            </span>
          </div>
          {busy && onStop ? (
            <button
              type="button"
              className="send-btn stop-btn"
              onClick={onStop}
              aria-label={agentMode ? 'Cancel task' : 'Stop response'}
              title={agentMode ? 'Cancel task' : 'Stop generating'}
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button className="send-btn" onClick={submit} disabled={!value.trim() || busy} aria-label="Send message">
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
      {speechError && <p className="voice-error" role="alert">{speechError}</p>}
      <p className="disclaimer">
        {agentMode
          ? (enabledToolCount > 0
            ? 'Agent Mode proposes steps and waits for your approval before running any enabled tool. Voice objectives submit when recognition ends.'
            : 'No agent tools are enabled yet. Open Settings to enable local tools. Voice objectives submit when recognition ends.')
          : 'FraudGPT can make mistakes. Check important information.'}
        {' '}Approve microphone access when prompted to use voice commands.
      </p>
    </div>
  )
}
