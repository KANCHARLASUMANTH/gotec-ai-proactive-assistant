
import { useState, useEffect, useCallback, useRef } from 'react'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'

function App() {
  const [backendStatus, setBackendStatus] = useState('Checking...')
  const [emailStatus, setEmailStatus] = useState('Checking...')
  const [monitoring, setMonitoring] = useState('Checking...')
  const [mcpStatus, setMcpStatus] = useState('Checking...')
  const [tasks, setTasks] = useState([])
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am GoTec.AI. I monitor your emails, identify important requests, track deadlines and help you manage tasks. Ask me anything about your emails or pending work.'
    }
  ])
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState(null)
  const [showDraft, setShowDraft] = useState(false)
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [activeView, setActiveView] = useState('inbox')
  const [search, setSearch] = useState('')
  const [selectedTask, setSelectedTask] = useState(null)
  const [threadMessages, setThreadMessages] = useState([])
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState('')
  const [notice, setNotice] = useState('')
  const seenTaskIds = useRef(null)

  const pendingTasks = tasks.filter(t => t.status === 'pending')
  const completedTasks = tasks.filter(t => t.status === 'completed')
  const dismissedTasks = tasks.filter(t => t.status === 'dismissed')

  const checkBackend = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/status`)
      if (!response.ok) throw new Error('Backend unavailable')
      const data = await response.json()

      setBackendStatus(data.connected ? 'Connected' : 'Disconnected')
      setEmailStatus(data.email_connected ? 'Connected' : 'Not connected')
      setMonitoring(data.monitoring || data.background_monitoring ? 'Active' : 'Not active')
      setMcpStatus(data.mcp_server ? 'Connected' : 'Not connected')
    } catch {
      setBackendStatus('Disconnected')
      setEmailStatus('Not connected')
      setMonitoring('Not active')
      setMcpStatus('Not connected')
    }
  }, [])

  const loadTasks = useCallback(async () => {
    try {
      setLoadingTasks(true)
      const response = await fetch(`${API_URL}/api/tasks`)
      if (!response.ok) throw new Error('Could not load tasks')

      const data = await response.json()
      if (!Array.isArray(data.tasks)) return

      const freshTasks = data.tasks.map(task => ({
        ...task,
        status: task.status || (task.completed ? 'completed' : 'pending')
      }))

      const currentIds = new Set(freshTasks.map(task => task.id))

      if (seenTaskIds.current !== null) {
        const newTasks = freshTasks.filter(
          task => !seenTaskIds.current.has(task.id) && task.status === 'pending'
        )

        if (newTasks.length > 0) {
          setMessages(prev => [
            ...prev,
            ...newTasks.map(task => ({
              role: 'assistant',
              text: `New proactive alert: ${task.title}. Priority: ${task.priority || 'Medium'}. Due: ${task.due || 'Not specified'}. ${task.description || ''}`
            }))
          ])
          setNotice(`${newTasks.length} new proactive alert${newTasks.length > 1 ? 's' : ''} detected`)
        }
      }

      seenTaskIds.current = currentIds
      setTasks(freshTasks)

      setSelectedTask(current =>
        current ? freshTasks.find(task => task.id === current.id) || null : null
      )
    } catch {
      // Keep existing tasks visible if the API temporarily fails.
    } finally {
      setLoadingTasks(false)
    }
  }, [])

  useEffect(() => {
    if (!selectedTask?.thread_id) {
      setThreadMessages([])
      setThreadError('')
      setThreadLoading(false)
      return
    }

    const controller = new AbortController()

    async function loadThread() {
      setThreadLoading(true)
      setThreadError('')
      setThreadMessages([])

      try {
        const response = await fetch(
          `${API_URL}/api/email/threads/${encodeURIComponent(selectedTask.thread_id)}`,
          { signal: controller.signal }
        )

        if (!response.ok) throw new Error('Could not load this Gmail conversation.')

        const data = await response.json()
        const emailMessages = Array.isArray(data) ? data : data.messages

        if (!Array.isArray(emailMessages)) {
          throw new Error('Unexpected email conversation response.')
        }

        setThreadMessages(emailMessages)
      } catch (error) {
        if (error.name !== 'AbortError') {
          setThreadError(error.message || 'Unable to load the original email.')
        }
      } finally {
        if (!controller.signal.aborted) setThreadLoading(false)
      }
    }

    loadThread()
    return () => controller.abort()
  }, [selectedTask?.thread_id])

  useEffect(() => {
    checkBackend()
    loadTasks()

    const interval = setInterval(() => {
      checkBackend()
      loadTasks()
    }, 15000)

    return () => clearInterval(interval)
  }, [checkBackend, loadTasks])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  async function sendMessage(event) {
    event.preventDefault()
    const text = message.trim()
    if (!text || sending) return

    setMessages(prev => [...prev, { role: 'user', text }])
    setMessage('')
    setSending(true)

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      })

      if (!response.ok) throw new Error('Chat unavailable')

      const data = await response.json()

      setMessages(prev => [
        ...prev,
        { role: 'assistant', text: data.response || 'I received your message.' }
      ])

      if (data.draft) {
        setDraft(data.draft)
        setShowDraft(true)
      }

      if (Array.isArray(data.tasks)) setTasks(data.tasks)
    } catch {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: 'I cannot reach the AI backend right now. Please check that your FastAPI server is running.'
        }
      ])
    } finally {
      setSending(false)
    }
  }

  async function updateTask(id, action) {
    const previousTasks = tasks
    const newStatus =
      action === 'complete' ? 'completed' :
      action === 'restore' ? 'pending' : 'dismissed'

    setTasks(prev =>
      prev.map(task =>
        task.id === id ? { ...task, status: newStatus } : task
      )
    )

    setSelectedTask(prev =>
      prev?.id === id ? { ...prev, status: newStatus } : prev
    )

    try {
      const response = await fetch(`${API_URL}/api/tasks/${id}/${action}`, {
        method: action === 'restore' ? 'PUT' : 'POST'
      })

      if (!response.ok) throw new Error('Task update failed')

      const taskTitle =
        previousTasks.find(task => task.id === id)?.title || 'Task'

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: action === 'complete'
            ? `Task marked completed: ${taskTitle}`
            : action === 'restore'
              ? `Task restored to pending: ${taskTitle}`
              : `Task dismissed: ${taskTitle}`
        }
      ])

      await loadTasks()
    } catch {
      setTasks(previousTasks)
      setSelectedTask(previousTasks.find(task => task.id === id) || null)
      setNotice('Could not update task. Please try again.')
    }
  }

  async function connectEmail() {
    try {
      const response = await fetch(`${API_URL}/api/email/connect`)
      if (!response.ok) throw new Error('Email connection unavailable')

      const data = await response.json()
      if (data.url) window.location.href = data.url
      else checkBackend()
    } catch {
      setNotice('Email connection is unavailable. Check Gmail OAuth configuration.')
    }
  }

  async function approveDraft() {
    if (!draft) return

    if (!draft.to || !draft.subject || !draft.body?.trim()) {
      setNotice('Draft is incomplete. Please do not send it.')
      return
    }

    try {
      const response = await fetch(`${API_URL}/api/email/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, approved: true })
      })

      if (!response.ok) throw new Error('Send failed')

      setMessages(prev => [
        ...prev,
        { role: 'assistant', text: 'Your approved email was submitted successfully.' }
      ])

      setDraft(null)
      setShowDraft(false)
      setNotice('Approved email submitted.')
    } catch {
      setNotice('Email was not sent. Please check the backend response.')
    }
  }

  const visibleTasks = tasks.filter(task => {
    const matchesSearch =
      `${task.title || ''} ${task.description || ''} ${task.source || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())

    if (!matchesSearch) return false
    if (activeView === 'pending') return task.status === 'pending'
    if (activeView === 'completed') return task.status === 'completed'
    if (activeView === 'dismissed') return task.status === 'dismissed'
    return true
  })

  const viewTitle = {
    inbox: 'Inbox',
    pending: 'Pending tasks',
    completed: 'Completed',
    dismissed: 'Dismissed',
    chat: 'AI Assistant',
    settings: 'System connections'
  }[activeView]

  function selectView(view) {
    setActiveView(view)
    setSelectedTask(null)
  }

  return (
    <div className="workspace">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">G</div>
          <div>
            <h1>GoTec<span>.AI</span></h1>
            <p>Proactive Personal Assistant</p>
          </div>
        </div>

        <div className="top-search">
          <span>⌕</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search emails, tasks and conversations"
          />
          <kbd>Search</kbd>
        </div>

        <div className="top-actions">
          <span className={`connection-indicator ${backendStatus === 'Connected' ? 'is-online' : ''}`}>
            <i /> {backendStatus}
          </span>
          <button
            className="refresh-button"
            onClick={() => { checkBackend(); loadTasks() }}
            title="Refresh"
          >↻</button>
          <div className="user-avatar">S</div>
        </div>
      </header>

      {notice && <div className="notice">{notice}</div>}

      <div className="main-layout">
        <aside className="sidebar">
          <button className="compose-button" onClick={connectEmail}>
            <span>＋</span> Connect Gmail
          </button>

          <div className="nav-label">WORKSPACE</div>

          <button className={`nav-item ${activeView === 'inbox' ? 'active' : ''}`} onClick={() => selectView('inbox')}>
            <span>✉</span> Inbox <b>{tasks.length}</b>
          </button>

          <button className={`nav-item ${activeView === 'pending' ? 'active' : ''}`} onClick={() => selectView('pending')}>
            <span>◷</span> Pending tasks <b>{pendingTasks.length}</b>
          </button>

          <button className={`nav-item ${activeView === 'completed' ? 'active' : ''}`} onClick={() => selectView('completed')}>
            <span>✓</span> Completed <b>{completedTasks.length}</b>
          </button>

          <button className={`nav-item ${activeView === 'dismissed' ? 'active' : ''}`} onClick={() => selectView('dismissed')}>
            <span>—</span> Dismissed <b>{dismissedTasks.length}</b>
          </button>

          <div className="nav-label nav-label-spaced">ASSISTANT</div>

          <button className={`nav-item ${activeView === 'chat' ? 'active' : ''}`} onClick={() => selectView('chat')}>
            <span>✦</span> AI Assistant
          </button>

          <button className={`nav-item ${activeView === 'settings' ? 'active' : ''}`} onClick={() => selectView('settings')}>
            <span>⚙</span> System status
          </button>

          <div className="sidebar-bottom">
            <div className="monitor-card">
              <div className="monitor-heading">
                <span className={monitoring === 'Active' ? 'pulse-dot' : 'offline-dot'} />
                AI Monitoring
              </div>
              <p>{monitoring === 'Active' ? 'Watching for important emails' : 'Monitoring not active'}</p>
            </div>
            <div className="sidebar-footer">GoTec.AI · Personal workspace</div>
          </div>
        </aside>

        <main className="content-panel">
          <div className="content-heading">
            <div>
              <div className="eyebrow">YOUR WORKSPACE / {activeView.toUpperCase()}</div>
              <h2>{selectedTask ? 'Email conversation' : viewTitle}</h2>
              <p>
                {selectedTask
                  ? 'Read the original email and manage its task'
                  : activeView === 'inbox'
                    ? 'Actionable emails identified by your AI assistant'
                    : activeView === 'chat'
                      ? 'Ask questions and manage your priorities'
                      : activeView === 'settings'
                        ? 'Live integration and service health'
                        : 'Review and manage your email-related tasks'}
              </p>
            </div>
            <button className="subtle-button" onClick={() => { checkBackend(); loadTasks() }}>
              ↻ Refresh
            </button>
          </div>

          {selectedTask ? (
            <section className="email-reader">
              <div className="reader-toolbar">
                <button className="reader-back" onClick={() => setSelectedTask(null)}>
                  ← Back to {activeView === 'inbox' ? 'Inbox' : viewTitle}
                </button>
                <span className={`status-tag ${selectedTask.status === 'pending' ? 'good' : ''}`}>
                  {selectedTask.status}
                </span>
              </div>

              <div className="reader-subject">
                <h2>{threadMessages[0]?.subject || selectedTask.title}</h2>
                <span className={`priority-tag ${(selectedTask.priority || 'medium').toLowerCase()}`}>
                  {selectedTask.priority || 'Medium'} priority
                </span>
              </div>

              <div className="reader-ai-summary">
                <div className="reader-ai-heading">✦ GoTec.AI task analysis</div>
                <h3>{selectedTask.title}</h3>
                <p>{selectedTask.description || 'No AI summary available.'}</p>
                <div className="reader-due">
                  Deadline: {selectedTask.due || 'Not specified'}
                </div>
              </div>

              <div className="reader-divider" />
              <h3 className="conversation-heading">Original Gmail conversation</h3>

              {threadLoading && (
                <div className="loading-line">Loading original Gmail messages…</div>
              )}

              {threadError && (
                <div className="thread-error">
                  {threadError}
                  <button className="subtle-button" onClick={() => loadTasks()}>
                    Refresh tasks
                  </button>
                </div>
              )}

              {!threadLoading && !threadError && threadMessages.length === 0 && (
                <p className="email-preview">No original messages were found in this conversation.</p>
              )}

              {threadMessages.map((email, index) => (
                <article className="original-email" key={email.id || index}>
                  <div className="original-email-header">
                    <div className="sender-avatar">
                      {(email.from || 'E').trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="sender-info">
                      <strong>{email.from || 'Unknown sender'}</strong>
                      <span>To: {email.to || 'Not specified'}</span>
                      <span>{email.date ? new Date(email.date).toLocaleString() : 'Date unavailable'}</span>
                    </div>
                  </div>
                  <div className="original-email-body">
                    {email.body || email.snippet || 'This email has no readable body.'}
                  </div>
                </article>
              ))}

              <div className="reader-actions">
                {selectedTask.status === 'pending' ? (
                  <>
                    <button
                      className="primary-action"
                      onClick={() => updateTask(selectedTask.id, 'complete')}
                    >
                      ✓ Mark as Completed
                    </button>
                    <button
                      className="subtle-button"
                      onClick={() => updateTask(selectedTask.id, 'dismiss')}
                    >
                      Dismiss task
                    </button>
                  </>
                ) : selectedTask.status === 'dismissed' ? (
                  <>
                    <span className="reader-final-status">This task is dismissed.</span>
                    <button
                      className="primary-action"
                      onClick={() => updateTask(selectedTask.id, 'restore')}
                    >
                      ↻ Restore Task
                    </button>
                  </>
                ) : (
                  <span className="reader-final-status">This task is completed.</span>
                )}
              </div>
            </section>
          ) : activeView === 'settings' ? (
            <div className="settings-list">
              {[
                ['FastAPI Backend', backendStatus, 'Application server'],
                ['Gmail Account', emailStatus, 'Google email integration'],
                ['MCP Server', mcpStatus, 'Email tools connection'],
                ['Background Monitoring', monitoring, 'Automatic email monitoring']
              ].map(([name, status, detail]) => (
                <div className="setting-row" key={name}>
                  <div className="setting-symbol">✦</div>
                  <div className="setting-copy">
                    <strong>{name}</strong><span>{detail}</span>
                  </div>
                  <span className={`status-tag ${status === 'Connected' || status === 'Active' ? 'good' : 'bad'}`}>
                    {status}
                  </span>
                </div>
              ))}
              <button className="primary-action" onClick={connectEmail}>
                Connect Gmail account
              </button>
            </div>
          ) : activeView === 'chat' ? (
            <div className="chat-focus">
              <div className="chat-focus-intro">
                <div className="assistant-orb">✦</div>
                <h3>How can I help you?</h3>
                <p>Ask about your emails, deadlines, priorities or pending tasks.</p>
              </div>
              <ChatMessages messages={messages} sending={sending} />
              <ChatForm message={message} setMessage={setMessage} sendMessage={sendMessage} sending={sending} />
            </div>
          ) : (
            <>
              <div className="list-toolbar">
                <div className="list-count">
                  {visibleTasks.length} {visibleTasks.length === 1 ? 'item' : 'items'}
                </div>
                <div className="filter-label">Sorted by latest activity</div>
              </div>

              {loadingTasks && <div className="loading-line">Syncing your workspace…</div>}

              {visibleTasks.length === 0 ? (
                <div className="empty-inbox">
                  <div className="empty-icon">✉</div>
                  <h3>{search ? 'No matching items' : 'Nothing here yet'}</h3>
                  <p>
                    {search
                      ? 'Try another search term.'
                      : 'Your AI assistant will show actionable email tasks here when they are detected.'}
                  </p>
                  {activeView === 'inbox' && (
                    <button className="primary-action" onClick={connectEmail}>
                      Connect Gmail
                    </button>
                  )}
                </div>
              ) : (
                <div className="email-list">
                  {visibleTasks.map(task => (
                    <button
                      className="email-row"
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                    >
                      <span className="mail-symbol">
                        {task.status === 'completed' ? '✓' : task.status === 'dismissed' ? '—' : '✉'}
                      </span>
                      <span className="email-main">
                        <strong>{task.source || 'Email sender'}</strong>
                        <span className="email-subject">{task.title}</span>
                        <span className="email-preview">{task.description || 'No additional details available.'}</span>
                      </span>
                      <span className="email-meta">
                        <span className={`priority-tag ${(task.priority || 'medium').toLowerCase()}`}>
                          {task.priority || 'Medium'}
                        </span>
                        <span className="due-label">{task.due || 'No deadline'}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </main>

        <aside className="assistant-panel">
          <div className="assistant-header">
            <div className="assistant-orb small">✦</div>
            <div>
              <strong>GoTec.AI Assistant</strong>
              <span><i /> Proactive assistant</span>
            </div>
            <button title="Open chat" onClick={() => selectView('chat')}>↗</button>
          </div>

          <div className="assistant-summary">
            <div className="summary-title">Your attention</div>
            <div className="summary-stats">
              <div><strong>{pendingTasks.length}</strong><span>Pending</span></div>
              <div><strong>{completedTasks.length}</strong><span>Done</span></div>
              <div><strong>{dismissedTasks.length}</strong><span>Dismissed</span></div>
            </div>
          </div>

          <div className="alert-heading"><span>✦</span> Proactive alerts</div>
          <div className="mini-alerts">
            {pendingTasks.slice(0, 3).map(task => (
              <button
                className="mini-alert"
                key={task.id}
                onClick={() => { setActiveView('inbox'); setSelectedTask(task) }}
              >
                <span className={`alert-priority ${(task.priority || 'medium').toLowerCase()}`} />
                <strong>{task.title}</strong>
                <span>{task.due || 'No deadline'} · {task.priority || 'Medium'} priority</span>
              </button>
            ))}
            {pendingTasks.length === 0 && (
              <p className="no-alerts">No pending alerts. Your inbox is clear.</p>
            )}
          </div>

          <div className="quick-chat-heading">Ask your assistant</div>
          <ChatMessages messages={messages.slice(-8)} sending={sending} compact />
          <ChatForm message={message} setMessage={setMessage} sendMessage={sendMessage} sending={sending} compact />

          <div className="assistant-disclaimer">
            AI suggestions are for review. Email sending requires your approval.
          </div>
        </aside>
      </div>

      {showDraft && draft && (
        <div className="modal-backdrop">
          <div className="draft-modal">
            <button className="modal-close" onClick={() => setShowDraft(false)}>×</button>
            <span className="eyebrow">YOUR APPROVAL REQUIRED</span>
            <h2>Review email draft</h2>
            <p>Check the recipient and message. Nothing will be sent until you approve.</p>
            <label>To</label>
            <div className="draft-field">{draft.to || 'Not specified'}</div>
            <label>Subject</label>
            <div className="draft-field">{draft.subject || 'No subject'}</div>
            <label>Message</label>
            <textarea value={draft.body || ''} readOnly rows={7} />
            <div className="modal-actions">
              <button
                className="primary-action"
                onClick={approveDraft}
                disabled={!draft.to || !draft.subject || !draft.body?.trim()}
              >
                Approve & Send
              </button>
              <button className="subtle-button" onClick={() => setShowDraft(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ChatMessages({ messages, sending, compact = false }) {
  return (
    <div className={`chat-messages ${compact ? 'compact' : ''}`}>
      {messages.map((item, index) => (
        <div className={`chat-bubble ${item.role}`} key={index}>
          <span className="bubble-avatar">{item.role === 'user' ? 'You' : '✦'}</span>
          <div>
            <strong>{item.role === 'user' ? 'You' : 'GoTec.AI'}</strong>
            <p>{item.text}</p>
          </div>
        </div>
      ))}
      {sending && <div className="typing-indicator">GoTec.AI is thinking…</div>}
    </div>
  )
}

function ChatForm({ message, setMessage, sendMessage, sending, compact = false }) {
  return (
    <form className={`chat-form ${compact ? 'compact' : ''}`} onSubmit={sendMessage}>
      <input
        value={message}
        onChange={e => setMessage(e.target.value)}
        placeholder="Ask about emails or tasks…"
        disabled={sending}
      />
      <button type="submit" disabled={sending || !message.trim()} aria-label="Send message">
        ↑
      </button>
    </form>
  )
}

export default App
