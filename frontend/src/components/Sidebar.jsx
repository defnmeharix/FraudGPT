import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, PanelLeftClose, MessageSquare, Folder, Settings, LogOut, MoreHorizontal } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Sidebar({ chats = [], activeId, onNewChat, onSelectChat, collapsed, onToggle }) {
  const [query, setQuery] = useState('')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const filtered = chats.filter((chat) =>
    (chat.title || 'New chat').toLowerCase().includes(query.toLowerCase())
  )

  return (
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="side-top">
        <button className="brand" onClick={() => navigate('/')}>
          <span className="brand-mark">;)</span><span>FraudGPT</span>
        </button>
        <button className="icon-btn subtle" onClick={onToggle} aria-label="Collapse sidebar">
          <PanelLeftClose size={18} />
        </button>
      </div>

      <button className="new-chat-btn" onClick={onNewChat}>
        <Plus size={17} /><span>New chat</span><kbd>⌘ K</kbd>
      </button>

      <label className="search-box">
        <Search size={15} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search chats" />
        <kbd>⌘ F</kbd>
      </label>

      <div className="side-scroll">
        <div className="section-label">WORKSPACE</div>
        <div className="nav-row" title="Project endpoints are not present in the current backend yet">
          <Folder size={16} /><span>Projects</span>
        </div>
        <div className="empty-side">Project management will appear here when the backend supports it.</div>

        <div className="section-heading">
          <span className="section-label">RECENTS</span><MoreHorizontal size={15} />
        </div>
        {filtered.map((chat) => (
          <button
            key={chat.id}
            className={`chat-row ${String(activeId) === String(chat.id) ? 'active' : ''}`}
            onClick={() => onSelectChat(chat)}
          >
            <MessageSquare size={15} /><span>{chat.title || 'New chat'}</span>
          </button>
        ))}
        {!filtered.length && (
          <div className="empty-side">{query ? 'No matching chats.' : 'Your conversations will appear here.'}</div>
        )}
      </div>

      <div className="side-bottom">
        <div className="nav-row" title="Settings are not connected yet">
          <Settings size={16} /><span>Settings</span>
        </div>
        <div className="profile-row">
          <div className="avatar">{(user?.name || user?.email || 'F').slice(0, 1).toUpperCase()}</div>
          <div className="profile-meta">
            <strong>{user?.name || 'FraudGPT user'}</strong>
            <small>{user?.email || 'Personal workspace'}</small>
          </div>
          <button
            className="icon-btn subtle"
            onClick={() => { logout(); navigate('/login') }}
            title="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
