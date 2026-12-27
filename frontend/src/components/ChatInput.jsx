import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Mic, MicOff, Paperclip, Square } from 'lucide-react'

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
  const textarea = useRef(null)
  const recognition = useRef(null)
  const handsFreeIntent = useRef(false)
  const transcript = useRef('')
  const speechSupported = typeof window !== 'undefined'
    && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  const submit = () => {
    const text = value.trim()
    if (!text || busy) return
    onSend(text)
    setValue('')
    if (textarea.current) textarea.current.style.height = 'auto'
  }

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setSpeechError('Speech recognition is not available in this browser.')
      return
    }

    setSpeechError('')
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
          transcript.current += event.results[index][0].transcript
        }
      }
    }
    instance.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechError('Microphone or browser speech-service permission was denied.')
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
          window.setTimeout(() => startListening(), 500)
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
        window.setTimeout(() => startListening(), 250)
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

  useEffect(() => () => {
    if (recognition.current) {
      recognition.current.onend = null
      recognition.current.stop()
    }
  }, [])

  return (
    <div className="composer-wrap">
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
                  title="Upload PDF, DOCX, or TXT"
                  type="button"
                  onClick={() => document.querySelector('#fraudgpt-document-upload')?.click()}
                  disabled={attachmentUploading || busy}
                >
                  <Paperclip size={17} />
                </button>
                <input
                  id="fraudgpt-document-upload"
                  type="file"
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (file) onUpload?.(file)
                  }}
                />
              </>
            )}
            <button
              className={`icon-btn voice-btn ${listening ? 'listening' : ''}`}
              type="button"
              onClick={() => {
                if (listening) {
                  handsFreeIntent.current = false
                  recognition.current?.stop()
                } else {
                  startListening()
                }
              }}
              disabled={busy || !speechSupported}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              aria-pressed={listening}
              title={speechSupported
                ? 'Voice input · the browser speech service may process audio'
                : 'Speech recognition is not available in this browser'}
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
        {' '}Browser speech recognition may process audio through your browser provider.
      </p>
    </div>
  )
}
