import { X, ShieldCheck, Bot } from 'lucide-react'

export default function AgentToolSettings({
  tools,
  loading,
  error,
  updatingTool,
  onToggleTool,
  onSetAllTools,
  preferences,
  onPreferencesChange,
  onSavePreferences,
  savingPreferences,
  models = [],
  runtime,
  onClose,
}) {
  const enabledCount = tools.filter((tool) => tool.enabled).length
  const allEnabled = tools.length > 0 && enabledCount === tools.length
  const anyEnabled = enabledCount > 0
  const isBulkUpdating = Boolean(updatingTool)

  return (
    <div className="settings-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        className="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <header className="settings-heading">
          <div>
            <div className="eyebrow">WORKSPACE &amp; ACCOUNT</div>
            <h2 id="settings-title">Settings</h2>
          </div>
          <button type="button" className="icon-btn subtle" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </header>
        {error && <p className="agent-task-error" role="alert">{error}</p>}
        {preferences && (
          <section className="settings-section" aria-labelledby="personalisation-heading">
            <div className="settings-section-head">
              <strong id="personalisation-heading">Personalisation &amp; Account</strong>
            </div>
            <div className="settings-preferences">
              <label>
                Display name
                <input
                  value={preferences.name || ''}
                  onChange={(event) => onPreferencesChange('name', event.target.value)}
                />
              </label>
              <label>
                Account email
                <input value={preferences.email || ''} readOnly />
              </label>
              <label>
                Default Ollama model
                <select
                  value={preferences.defaultModel || ''}
                  onChange={(event) => onPreferencesChange('defaultModel', event.target.value)}
                >
                  <option value="">Use backend default</option>
                  {models.map((model) => <option key={model} value={model}>{model}</option>)}
                </select>
              </label>
              <label>
                Theme
                <select
                  value={preferences.theme || 'dark'}
                  onChange={(event) => onPreferencesChange('theme', event.target.value)}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </label>
              <label>
                Voice language
                <select
                  value={preferences.language || 'ta-IN'}
                  onChange={(event) => onPreferencesChange('language', event.target.value)}
                >
                  <option value="ta-IN">Tamil (India)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </label>
              <label>
                Voice
                <input
                  value={preferences.voiceName || ''}
                  onChange={(event) => onPreferencesChange('voiceName', event.target.value)}
                  placeholder="Optional browser voice name"
                />
              </label>
              <label>
                Current password
                <input
                  type="password"
                  value={preferences.currentPassword || ''}
                  onChange={(event) => onPreferencesChange('currentPassword', event.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  value={preferences.newPassword || ''}
                  onChange={(event) => onPreferencesChange('newPassword', event.target.value)}
                  autoComplete="new-password"
                />
              </label>
              <div className="settings-switches">
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences.handsFree)}
                    onChange={(event) => onPreferencesChange('handsFree', event.target.checked)}
                  />
                  Hands-free Agent Mode
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences.autoSpeak)}
                    onChange={(event) => onPreferencesChange('autoSpeak', event.target.checked)}
                  />
                  Speak responses automatically
                </label>
              </div>
              <button
                type="button"
                className="primary-btn settings-save"
                onClick={onSavePreferences}
                disabled={savingPreferences}
              >
                {savingPreferences ? 'Saving…' : 'Save preferences'}
              </button>
              {runtime && (
                <div className="runtime-status">
                  <strong>Local runtime</strong>
                  <span>Ollama: {runtime.ollamaAvailable ? 'available' : 'offline'}</span>
                  <span>Docker: {runtime.dockerAvailable ? 'available' : 'offline'}</span>
                  <span>Sandbox image: {runtime.sandboxImageAvailable ? 'available' : 'missing'}</span>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="settings-section agent-permissions-section" aria-labelledby="agent-permissions-heading">
          <div className="settings-section-head">
            <div className="agent-permissions-title">
              <Bot size={16} />
              <div>
                <strong id="agent-permissions-heading">Agentic AI permissions</strong>
                <small>{enabledCount} of {tools.length} tool{tools.length === 1 ? '' : 's'} enabled</small>
              </div>
            </div>
            {tools.length > 0 && onSetAllTools && (
              <div className="agent-permissions-bulk">
                <button
                  type="button"
                  className="bulk-perm-btn"
                  disabled={isBulkUpdating || allEnabled}
                  onClick={() => onSetAllTools(true)}
                >
                  Enable all
                </button>
                <button
                  type="button"
                  className="bulk-perm-btn subtle-bulk"
                  disabled={isBulkUpdating || !anyEnabled}
                  onClick={() => onSetAllTools(false)}
                >
                  Disable all
                </button>
              </div>
            )}
          </div>
          <p className="settings-description">
            Control which local tools Agent Mode can propose. Every tool action still waits for your approval before executing.
          </p>
          {loading ? (
            <p className="settings-empty">Loading registered tools…</p>
          ) : tools.length ? (
            <div className="tool-permission-list">
              {tools.map((tool) => (
                <article className="tool-permission-card" key={tool.name}>
                  <div className="tool-permission-title">
                    <div>
                      <strong>{tool.name}</strong>
                      <small>{tool.permission.toLowerCase()} permission · max {tool.maxExecutionSeconds}s</small>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label={`Enable ${tool.name}`}
                      aria-checked={tool.enabled}
                      className={`permission-switch ${tool.enabled ? 'enabled' : ''}`}
                      disabled={isBulkUpdating}
                      onClick={() => onToggleTool(tool)}
                    >
                      <span />
                    </button>
                  </div>
                  <p>{tool.description}</p>
                  <div className="tool-approval-note">
                    <ShieldCheck size={14} />
                    {tool.approvalRequired
                      ? 'Approval required for every execution.'
                      : 'Each planned action is shown for approval before execution.'}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="settings-empty">
              No tools are registered in this backend yet. Restart the backend after adding a local tool.
            </p>
          )}
        </section>
      </section>
    </div>
  )
}
