import { useState, useEffect, useCallback, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'

function App() {

  // ============================================
  // APPLICATION STATE
  // ============================================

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
  const [activeView, setActiveView] = useState('dashboard')
  const [search, setSearch] = useState('')
  const [selectedTask, setSelectedTask] = useState(null)
  const [threadMessages, setThreadMessages] = useState([])
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState('')
  const [notice, setNotice] = useState('')
  const [historyLoading, setHistoryLoading] = useState(true)

  // Notification states

  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [notificationLoading, setNotificationLoading] = useState(true)
  const [notificationError, setNotificationError] = useState('')

  const lastNotificationId = useRef(null)
  const historySnapshotAt = useRef(0)
  const notificationRequestId = useRef(0)

  // ============================================
  // TASK STATISTICS
  // ============================================

  const pendingTasks = tasks.filter(
    task => task.status === 'pending'
  )

  const completedTasks = tasks.filter(
    task => task.status === 'completed'
  )

  const dismissedTasks = tasks.filter(
    task => task.status === 'dismissed'
  )

  // ============================================
  // BACKEND CONNECTION STATUS
  // ============================================

  const checkBackend = useCallback(async () => {

    try {

      const response = await fetch(
        `${API_URL}/api/status`
      )

      if (!response.ok) {
        throw new Error('Backend unavailable')
      }

      const data = await response.json()

      setBackendStatus(
        data.connected ? 'Connected' : 'Disconnected'
      )

      setEmailStatus(
        data.email_connected ? 'Connected' : 'Not connected'
      )

      setMonitoring(
        data.monitoring || data.background_monitoring
          ? 'Active'
          : 'Not active'
      )

      setMcpStatus(
        data.mcp_server ? 'Connected' : 'Not connected'
      )

    } catch {

      setBackendStatus('Disconnected')
      setEmailStatus('Not connected')
      setMonitoring('Not active')
      setMcpStatus('Not connected')

    }

  }, [])

  // ============================================
  // LOAD EMAIL TASKS
  // ============================================

  const loadTasks = useCallback(async () => {

    try {

      setLoadingTasks(true)

      const response = await fetch(
        `${API_URL}/api/tasks`
      )

      if (!response.ok) {
        throw new Error('Could not load tasks')
      }

      const data = await response.json()

      if (!Array.isArray(data.tasks)) return

      const freshTasks = data.tasks.map(task => ({
        ...task,

        status:
          task.status ||
          (task.completed ? 'completed' : 'pending')
      }))

      setTasks(freshTasks)

      setSelectedTask(current =>
        current
          ? freshTasks.find(
              task => task.id === current.id
            ) || null
          : null
      )

    } catch (error) {

      console.error(
        'Could not load tasks:',
        error
      )

    } finally {

      setLoadingTasks(false)

    }

  }, [])

  // ============================================
  // LOAD PERSISTENT NOTIFICATIONS
  // ============================================

  const loadNotifications = useCallback(async (signal) => {

    const requestId = ++notificationRequestId.current

    try {

      const response = await fetch(
        `${API_URL}/api/notifications?limit=100`,
        signal ? { signal } : {}
      )

      if (!response.ok) {
        throw new Error('Notification service unavailable')
      }

      const data = await response.json()

      if (
        signal?.aborted ||
        requestId !== notificationRequestId.current
      ) {
        return
      }

      if (!Array.isArray(data.notifications)) return

      const incoming = data.notifications.filter(
        item =>
          item &&
          Number.isFinite(Number(item.id)) &&
          typeof item.message === 'string'
      )

      setNotifications(incoming)

      setUnreadCount(
        Number(data.unread_count) || 0
      )

      setNotificationError('')

      const newestId = incoming.reduce(
        (maximum, item) =>
          Math.max(maximum, Number(item.id)),
        0
      )

      // First load establishes a notification baseline.
      // Existing alerts are restored from chat history.

      if (lastNotificationId.current === null) {

        if (historySnapshotAt.current > 0) {

          // Recover notifications if initial notification
          // loading failed but chat history loaded.

          lastNotificationId.current = 0

        } else {

          lastNotificationId.current = newestId
          return

        }

      }

      const newNotifications = incoming
        .filter(
          item => Number(item.id) > lastNotificationId.current
        )
        .sort(
          (a, b) => Number(a.id) - Number(b.id)
        )

      lastNotificationId.current = Math.max(
        lastNotificationId.current,
        newestId
      )

      if (newNotifications.length > 0) {

        setMessages(previous => {

          const nextMessages = [...previous]

          for (const item of newNotifications) {

            const alreadyAdded = nextMessages.some(
              entry =>
                entry.notificationId === Number(item.id)
            )

            if (alreadyAdded) continue

            const timestamp = Date.parse(item.created_at)

            // A notification might already be present in
            // the initial restored conversation history.

            const existingIndex =
              Number.isFinite(timestamp) &&
              timestamp <= historySnapshotAt.current

                ? nextMessages.findIndex(
                    entry =>
                      entry.restored &&
                      !entry.notificationId &&
                      entry.role === 'assistant' &&
                      entry.text === item.message
                  )

                : -1

            if (existingIndex !== -1) {

              nextMessages[existingIndex] = {
                ...nextMessages[existingIndex],
                notificationId: Number(item.id)
              }

            } else {

              nextMessages.push({
                role: 'assistant',
                text: item.message,
                notificationId: Number(item.id)
              })

            }

          }

          return nextMessages

        })

        const genuinelyNew = newNotifications.filter(item => {
          const timestamp = Date.parse(item.created_at)

          return (
            !Number.isFinite(timestamp) ||
            timestamp > historySnapshotAt.current
          )
        })

        if (genuinelyNew.length > 0) {

          setNotice(
            `${genuinelyNew.length} new proactive notification${genuinelyNew.length > 1 ? 's' : ''}`
          )

        }

      }

    } catch (error) {

      if (
        error.name !== 'AbortError' &&
        requestId === notificationRequestId.current
      ) {

        console.error(
          'Notification loading failed:',
          error
        )

        setNotificationError(
          'Unable to load notifications. Please refresh.'
        )

      }

    } finally {

      if (
        !signal?.aborted &&
        requestId === notificationRequestId.current
      ) {

        setNotificationLoading(false)

      }

    }

  }, [])

  // ============================================
  // RESTORE CONVERSATION HISTORY
  // ============================================

  useEffect(() => {

    const controller = new AbortController()

    async function initializeConversation() {

      try {

        await loadNotifications(
          controller.signal
        )

        if (controller.signal.aborted) return

        const response = await fetch(
          `${API_URL}/api/chat/history`,
          {
            signal: controller.signal
          }
        )

        if (!response.ok) {
          throw new Error('Could not load chat history')
        }

        const data = await response.json()

        if (
          controller.signal.aborted ||
          !Array.isArray(data.messages)
        ) {
          return
        }

        const restoredMessages = data.messages
          .filter(
            item =>
              item &&
              ['user', 'assistant'].includes(item.role) &&
              typeof item.message === 'string'
          )
          .map(item => ({
            role: item.role,
            text: item.message,
            restored: true
          }))

        historySnapshotAt.current = Date.now()

        if (restoredMessages.length > 0) {

          setMessages(previous => [
            ...restoredMessages,
            ...previous.slice(1)
          ])

        }

      } catch (error) {

        if (error.name !== 'AbortError') {

          console.error(
            'Chat history restoration failed:',
            error
          )

        }

      } finally {

        if (!controller.signal.aborted) {

          setHistoryLoading(false)

        }

      }

    }

    initializeConversation()

    return () => controller.abort()

  }, [loadNotifications])

  // ============================================
  // AUTOMATIC BACKGROUND REFRESH
  // ============================================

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

    if (historyLoading) return

    const interval = setInterval(() => {

      loadNotifications()

    }, 10000)

    return () => clearInterval(interval)

  }, [historyLoading, loadNotifications])

  // ============================================
  // NOTIFICATION TIMEOUT
  // ============================================

  useEffect(() => {

    if (!notice) return

    const timer = setTimeout(() => {

      setNotice('')

    }, 5000)

    return () => clearTimeout(timer)

  }, [notice])

  function refreshAll() {

    checkBackend()
    loadTasks()

    if (!historyLoading) {

      loadNotifications()

    }

  }

  // ============================================
  // MARK NOTIFICATION AS READ
  // ============================================

  async function markAsRead(notificationId) {

    try {

      const response = await fetch(
        `${API_URL}/api/notifications/${notificationId}/read`,
        {
          method: 'POST'
        }
      )

      if (!response.ok) {

        throw new Error(
          'Could not mark notification as read'
        )

      }

      const data = await response.json()

      setNotifications(previous =>
        previous.map(item =>
          item.id === notificationId
            ? {
                ...item,
                is_read: true
              }
            : item
        )
      )

      setUnreadCount(
        Number(data.unread_count) || 0
      )

      await loadNotifications()

      return true

    } catch {

      setNotice(
        'Unable to update notification.'
      )

      return false

    }

  }

  // ============================================
  // MARK ALL NOTIFICATIONS AS READ
  // ============================================

  async function markAllAsRead() {

    try {

      const response = await fetch(
        `${API_URL}/api/notifications/read-all`,
        {
          method: 'POST'
        }
      )

      if (!response.ok) {

        throw new Error(
          'Could not mark notifications as read'
        )

      }

      const data = await response.json()

      setNotifications(previous =>
        previous.map(item => ({
          ...item,
          is_read: true
        }))
      )

      setUnreadCount(
        Number(data.unread_count) || 0
      )

      await loadNotifications()

    } catch {

      setNotice(
        'Unable to mark all notifications as read.'
      )

    }

  }

  // ============================================
  // OPEN NOTIFICATION TASK
  // ============================================

  async function openNotification(notification) {

    if (!notification.is_read) {

      await markAsRead(
        notification.id
      )

    }

    setNotificationOpen(false)

    const task = tasks.find(
      item =>
        Number(item.id) === Number(notification.task_id)
    )

    if (task) {

      setSearch('')
      setActiveView('inbox')
      setSelectedTask(task)

    } else {

      selectView('chat')

    }

  }

  // ============================================
  // LOAD ORIGINAL GMAIL CONVERSATION
  // ============================================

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
          `${API_URL}/api/email/threads/${encodeURIComponent(
            selectedTask.thread_id
          )}`,
          {
            signal: controller.signal
          }
        )

        if (!response.ok) {

          throw new Error(
            'Could not load this Gmail conversation.'
          )

        }

        const data = await response.json()

        const emailMessages = Array.isArray(data)
          ? data
          : data.messages

        if (!Array.isArray(emailMessages)) {

          throw new Error(
            'Unexpected email conversation response.'
          )

        }

        if (!controller.signal.aborted) {

          setThreadMessages(emailMessages)

        }

      } catch (error) {

        if (error.name !== 'AbortError') {

          setThreadError(
            error.message ||
            'Unable to load the original email.'
          )

        }

      } finally {

        if (!controller.signal.aborted) {

          setThreadLoading(false)

        }

      }

    }

    loadThread()

    return () => controller.abort()

  }, [selectedTask?.thread_id])

  // ============================================
  // AI CHAT
  // ============================================

  async function sendMessage(event) {

    event.preventDefault()

    const text = message.trim()

    if (!text || sending || historyLoading) return

    setMessages(previous => [
      ...previous,
      {
        role: 'user',
        text
      }
    ])

    setMessage('')
    setSending(true)

    try {

      const response = await fetch(
        `${API_URL}/api/chat`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify({
            message: text
          })
        }
      )

      if (!response.ok) {

        throw new Error('Chat unavailable')

      }

      const data = await response.json()

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',
          text: data.response || 'I received your message.'
        }
      ])

      if (data.draft) {

        setDraft(data.draft)
        setShowDraft(true)

      }

      if (Array.isArray(data.tasks)) {

        setTasks(data.tasks)

      }

    } catch {

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',

          text: 'I cannot reach the AI backend right now. Please check that your FastAPI server is running.'
        }
      ])

    } finally {

      setSending(false)

    }

  }

  // ============================================
  // UPDATE TASK
  // ============================================

  async function updateTask(id, action) {

    const previousTasks = tasks

    const newStatus =
      action === 'complete'
        ? 'completed'
        : action === 'restore'
          ? 'pending'
          : 'dismissed'

    setTasks(previous =>
      previous.map(task =>
        task.id === id
          ? {
              ...task,
              status: newStatus
            }
          : task
      )
    )

    setSelectedTask(previous =>
      previous?.id === id
        ? {
            ...previous,
            status: newStatus
          }
        : previous
    )

    try {

      const response = await fetch(
        `${API_URL}/api/tasks/${id}/${action}`,
        {
          method:
            action === 'restore'
              ? 'PUT'
              : 'POST'
        }
      )

      if (!response.ok) {
        throw new Error('Task update failed')
      }

      const taskTitle =
        previousTasks.find(
          task => task.id === id
        )?.title || 'Task'

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',

          text:
            action === 'complete'
              ? `Task marked completed: ${taskTitle}`
              : action === 'restore'
                ? `Task restored to pending: ${taskTitle}`
                : `Task dismissed: ${taskTitle}`
        }
      ])

      await loadTasks()

    } catch {

      setTasks(previousTasks)

      setSelectedTask(
        previousTasks.find(
          task => task.id === id
        ) || null
      )

      setNotice(
        'Could not update task. Please try again.'
      )

    }

  }

  // ============================================
  // GMAIL CONNECTION
  // ============================================

  async function connectEmail() {

    try {

      const response = await fetch(
        `${API_URL}/api/email/connect`
      )

      if (!response.ok) {

        throw new Error(
          'Email connection unavailable'
        )

      }

      const data = await response.json()

      if (data.url) {

        window.location.href = data.url

      } else {

        checkBackend()

      }

    } catch {

      setNotice(
        'Email connection is unavailable. Check Gmail OAuth configuration.'
      )

    }

  }

  // ============================================
  // APPROVE EMAIL DRAFT
  // ============================================

  async function approveDraft() {

    if (!draft) return

    if (
      !draft.to ||
      !draft.subject ||
      !draft.body?.trim()
    ) {

      setNotice(
        'Draft is incomplete. Please do not send it.'
      )

      return
    }

    try {

      const response = await fetch(
        `${API_URL}/api/email/send`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify({
            ...draft,
            approved: true
          })
        }
      )

      if (!response.ok) {
        throw new Error('Send failed')
      }

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',

          text: 'Your approved email was submitted successfully.'
        }
      ])

      setDraft(null)
      setShowDraft(false)

      setNotice(
        'Approved email submitted.'
      )

    } catch {

      setNotice(
        'Email was not sent. Please check the backend response.'
      )

    }

  }

  // ============================================
  // SEARCH AND FILTER
  // ============================================

  const visibleTasks = tasks.filter(task => {

    const matchesSearch =
      `${task.title || ''} ${task.description || ''} ${task.source || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())

    if (!matchesSearch) return false

    if (activeView === 'pending') {
      return task.status === 'pending'
    }

    if (activeView === 'completed') {
      return task.status === 'completed'
    }

    if (activeView === 'dismissed') {
      return task.status === 'dismissed'
    }

    return true

  })

  const viewTitle = {
    dashboard: 'Workspace Overview',
    inbox: 'Inbox',
    pending: 'Pending Tasks',
    completed: 'Completed Tasks',
    dismissed: 'Dismissed Tasks',
    chat: 'AI Assistant',
    settings: 'System Status'
  }[activeView]

  function selectView(view) {

    setActiveView(view)
    setSelectedTask(null)
    setSearch('')

  }

  // ============================================
  // APPLICATION UI
  // ============================================

  return (

    <div className="workspace">

      {/* TOP NAVIGATION */}

      <header className="topbar">

        <div className="brand">

          <div className="brand-mark">G</div>

          <div>

            <h1>
              GoTec<span>.AI</span>
            </h1>

            <p>Proactive Personal Assistant</p>

          </div>

        </div>

        <div className="top-search">

          <span>⌕</span>

          <input
            value={search}
            onChange={e => {

              const value = e.target.value

              setSearch(value)

              if (value.trim()) {

                setActiveView('inbox')
                setSelectedTask(null)

              }

            }}
            placeholder="Search email tasks"
          />

        </div>

        <div
          className="top-actions"
          style={{ position: 'relative' }}
        >

          <span
            className={`connection-indicator ${
              backendStatus === 'Connected'
                ? 'is-online'
                : ''
            }`}
          >

            <i />

            {backendStatus}

          </span>

          <button
            className="refresh-button"
            onClick={refreshAll}
            title="Refresh"
          >
            ↻
          </button>

          {/* NOTIFICATION BELL */}

          <button
            className="refresh-button notification-button"
            style={{ position: 'relative' }}
            title="Notifications"
            aria-label={`Notifications, ${unreadCount} unread`}
            aria-expanded={notificationOpen}
            onClick={() => {

              setNotificationOpen(previous => !previous)

              if (!historyLoading) {

                loadNotifications()

              }

            }}
          >

            <span style={{ fontSize: '18px' }}>
              ♧
            </span>

            {unreadCount > 0 && (

              <span
                style={{
                  position: 'absolute',
                  top: '-6px',
                  right: '-6px',
                  background: '#dc2626',
                  color: '#ffffff',
                  borderRadius: '20px',
                  minWidth: '18px',
                  height: '18px',
                  padding: '0 4px',
                  fontSize: '10px',
                  fontWeight: 700,
                  display: 'grid',
                  placeItems: 'center'
                }}
              >

                {unreadCount > 99
                  ? '99+'
                  : unreadCount}

              </span>

            )}

          </button>

          <div className="user-avatar">
            S
          </div>

          {notificationOpen && (

            <NotificationPanel
              notifications={notifications}
              unreadCount={unreadCount}
              loading={notificationLoading}
              error={notificationError}
              onClose={() => setNotificationOpen(false)}
              onReadAll={markAllAsRead}
              onOpen={openNotification}
              onRefresh={() => loadNotifications()}
            />

          )}

        </div>

      </header>

      {notice && (

        <div className="notice">
          {notice}
        </div>

      )}

      <div className="main-layout">

        {/* SIDEBAR */}

        <aside className="sidebar">

          <button
            className="compose-button"
            onClick={() =>
              emailStatus === 'Connected'
                ? selectView('settings')
                : connectEmail()
            }
          >

            <span>

              {emailStatus === 'Connected'
                ? '✓'
                : '＋'}

            </span>

            {emailStatus === 'Connected'
              ? 'Gmail Connected'
              : 'Connect Gmail'}

          </button>

          <div className="nav-label">
            WORKSPACE
          </div>

          <button
            className={`nav-item ${
              activeView === 'dashboard' ? 'active' : ''
            }`}
            onClick={() => selectView('dashboard')}
          >
            <span>▦</span>
            Overview
          </button>

          <button
            className={`nav-item ${
              activeView === 'inbox' ? 'active' : ''
            }`}
            onClick={() => selectView('inbox')}
          >
            <span>✉</span>
            Inbox
            <b>{tasks.length}</b>
          </button>

          <button
            className={`nav-item ${
              activeView === 'pending' ? 'active' : ''
            }`}
            onClick={() => selectView('pending')}
          >
            <span>◷</span>
            Pending Tasks
            <b>{pendingTasks.length}</b>
          </button>

          <button
            className={`nav-item ${
              activeView === 'completed' ? 'active' : ''
            }`}
            onClick={() => selectView('completed')}
          >
            <span>✓</span>
            Completed
            <b>{completedTasks.length}</b>
          </button>

          <button
            className={`nav-item ${
              activeView === 'dismissed' ? 'active' : ''
            }`}
            onClick={() => selectView('dismissed')}
          >
            <span>−</span>
            Dismissed
            <b>{dismissedTasks.length}</b>
          </button>

          <div className="nav-label nav-label-spaced">
            ASSISTANT
          </div>

          <button
            className={`nav-item ${
              activeView === 'chat' ? 'active' : ''
            }`}
            onClick={() => selectView('chat')}
          >

            <span>✦</span>

            AI Assistant

            {unreadCount > 0 && (
              <b>{unreadCount}</b>
            )}

          </button>

          <button
            className={`nav-item ${
              activeView === 'settings' ? 'active' : ''
            }`}
            onClick={() => selectView('settings')}
          >
            <span>⚙</span>
            System Status
          </button>

          <div className="sidebar-bottom">

            <div className="monitor-card">

              <div className="monitor-heading">

                <span
                  className={
                    monitoring === 'Active'
                      ? 'pulse-dot'
                      : 'offline-dot'
                  }
                />

                AI Monitoring

              </div>

              <p>

                {monitoring === 'Active'

                  ? 'Watching for important emails'

                  : 'Monitoring not active'}

              </p>

            </div>

            <div className="sidebar-footer">
              GoTec.AI · Personal workspace
            </div>

          </div>

        </aside>

        {/* MAIN CONTENT */}

        <main
          className="content-panel"
          style={{ gridColumn: '2 / -1' }}
        >

          <div className="content-heading">

            <div>

              <div className="eyebrow">

                YOUR WORKSPACE / {activeView.toUpperCase()}

              </div>

              <h2>

                {selectedTask
                  ? 'Email Conversation'
                  : viewTitle}

              </h2>

              <p>

                {selectedTask
                  ? 'Read the original email and manage its task'
                  : activeView === 'dashboard'
                    ? 'Track email tasks and monitor your workspace'
                    : activeView === 'inbox'
                      ? 'Actionable emails identified by your AI assistant'
                      : activeView === 'chat'
                        ? 'Ask questions and manage your priorities'
                        : activeView === 'settings'
                          ? 'Live integration and service health'
                          : 'Review and manage your email-related tasks'}

              </p>

            </div>

            <button
              className="subtle-button"
              onClick={refreshAll}
            >
              ↻ Refresh
            </button>

          </div>

          {/* ORIGINAL EMAIL CONVERSATION */}

          {selectedTask ? (

            <section className="email-reader">

              <div className="reader-toolbar">

                <button
                  className="reader-back"
                  onClick={() => setSelectedTask(null)}
                >
                  ← Back to {viewTitle}
                </button>

                <span className="status-tag">
                  {selectedTask.status}
                </span>

              </div>

              <div className="reader-subject">

                <h2>

                  {threadMessages[0]?.subject ||
                    selectedTask.title}

                </h2>

                <span
                  className={`priority-tag ${(
                    selectedTask.priority || 'medium'
                  ).toLowerCase()}`}
                >

                  {selectedTask.priority || 'Medium'} Priority

                </span>

              </div>

              <div className="reader-ai-summary">

                <div className="reader-ai-heading">
                  ✦ GoTec.AI Task Analysis
                </div>

                <h3>{selectedTask.title}</h3>

                <p>

                  {selectedTask.description ||
                    'No AI summary available.'}

                </p>

                <div className="reader-due">

                  Deadline: {selectedTask.due || 'Not specified'}

                </div>

              </div>

              <div className="reader-divider" />

              <h3 className="conversation-heading">
                Original Gmail Conversation
              </h3>

              {threadLoading && (

                <div className="loading-line">
                  Loading original Gmail messages…
                </div>

              )}

              {threadError && (

                <div className="thread-error">

                  {threadError}

                  <button
                    className="subtle-button"
                    onClick={() => loadTasks()}
                  >
                    Refresh Tasks
                  </button>

                </div>

              )}

              {!threadLoading &&
                !threadError &&
                threadMessages.length === 0 && (

                  <p>No original messages were found.</p>

                )}

              {threadMessages.map((email, index) => (

                <article
                  className="original-email"
                  key={email.id || index}
                >

                  <div className="original-email-header">

                    <div className="sender-avatar">

                      {(email.from || 'E')
                        .trim()
                        .charAt(0)
                        .toUpperCase()}

                    </div>

                    <div className="sender-info">

                      <strong>
                        {email.from || 'Unknown sender'}
                      </strong>

                      <span>
                        To: {email.to || 'Not specified'}
                      </span>

                      <span>

                        {email.date

                          ? new Date(email.date).toLocaleString()

                          : 'Date unavailable'}

                      </span>

                    </div>

                  </div>

                  <div className="original-email-body">

                    {email.body ||
                      email.snippet ||
                      'This email has no readable body.'}

                  </div>

                </article>

              ))}

              <div className="reader-actions">

                {selectedTask.status === 'pending' ? (

                  <>

                    <button
                      className="primary-action"
                      onClick={() =>
                        updateTask(
                          selectedTask.id,
                          'complete'
                        )
                      }
                    >
                      ✓ Mark as Completed
                    </button>

                    <button
                      className="subtle-button"
                      onClick={() =>
                        updateTask(
                          selectedTask.id,
                          'dismiss'
                        )
                      }
                    >
                      Dismiss Task
                    </button>

                  </>

                ) : selectedTask.status === 'dismissed' ? (

                  <>

                    <span className="reader-final-status">
                      This task is dismissed.
                    </span>

                    <button
                      className="primary-action"
                      onClick={() =>
                        updateTask(
                          selectedTask.id,
                          'restore'
                        )
                      }
                    >
                      ↻ Restore Task
                    </button>

                  </>

                ) : (

                  <span className="reader-final-status">
                    This task is completed.
                  </span>

                )}

              </div>

            </section>

          ) : activeView === 'dashboard' ? (

            <Dashboard
              tasks={tasks}
              pendingTasks={pendingTasks}
              completedTasks={completedTasks}
              dismissedTasks={dismissedTasks}
              emailStatus={emailStatus}
              monitoring={monitoring}
              loadingTasks={loadingTasks}
              onNavigate={selectView}
              onOpenTask={task => {

                setSearch('')
                setActiveView('inbox')
                setSelectedTask(task)

              }}
            />

          ) : activeView === 'settings' ? (

            <div className="settings-list">

              {[
                [
                  'FastAPI Backend',
                  backendStatus,
                  'Application server'
                ],
                [
                  'Gmail Account',
                  emailStatus,
                  'Google email integration'
                ],
                [
                  'MCP Server',
                  mcpStatus,
                  'Email tools connection'
                ],
                [
                  'Background Monitoring',
                  monitoring,
                  'Automatic email monitoring'
                ]
              ].map(([name, status, detail]) => (

                <div
                  className="setting-row"
                  key={name}
                >

                  <div className="setting-symbol">✦</div>

                  <div className="setting-copy">

                    <strong>{name}</strong>
                    <span>{detail}</span>

                  </div>

                  <span
                    className={`status-tag ${
                      status === 'Connected' ||
                      status === 'Active'
                        ? 'good'
                        : 'bad'
                    }`}
                  >

                    {status}

                  </span>

                </div>

              ))}

              <button
                className="primary-action"
                onClick={connectEmail}
              >
                Connect Gmail Account
              </button>

            </div>

          ) : activeView === 'chat' ? (

            <div className="chat-focus">

              <div className="chat-focus-intro">

                <div className="assistant-orb">✦</div>

                <h3>How can I help you?</h3>

                <p>

                  Ask about your emails, deadlines,
                  priorities or pending tasks.

                </p>

              </div>

              {historyLoading ? (

                <div className="loading-line">
                  Restoring conversation history...
                </div>

              ) : (

                <ChatMessages
                  messages={messages}
                  sending={sending}
                />

              )}

              <ChatForm
                message={message}
                setMessage={setMessage}
                sendMessage={sendMessage}
                sending={sending || historyLoading}
              />

            </div>

          ) : (

            <>

              <div className="list-toolbar">

                <div className="list-count">
                  {visibleTasks.length} items
                </div>

                <div className="filter-label">
                  Sorted by latest activity
                </div>

              </div>

              {loadingTasks && (

                <div className="loading-line">
                  Syncing your workspace…
                </div>

              )}

              {visibleTasks.length === 0 ? (

                <div className="empty-inbox">

                  <div className="empty-icon">✉</div>

                  <h3>

                    {search
                      ? 'No matching items'
                      : 'Nothing here yet'}

                  </h3>

                  <p>

                    {search
                      ? 'Try another search term.'
                      : 'Your AI assistant will show actionable email tasks here when they are detected.'}

                  </p>

                  {activeView === 'inbox' && (

                    <button
                      className="primary-action"
                      onClick={connectEmail}
                    >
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

                        {task.status === 'completed'
                          ? '✓'
                          : task.status === 'dismissed'
                            ? '−'
                            : '✉'}

                      </span>

                      <span className="email-main">

                        <strong>
                          {task.source || 'Email sender'}
                        </strong>

                        <span className="email-subject">
                          {task.title}
                        </span>

                        <span className="email-preview">

                          {task.description ||
                            'No additional details available.'}

                        </span>

                      </span>

                      <span className="email-meta">

                        <span
                          className={`priority-tag ${(
                            task.priority || 'medium'
                          ).toLowerCase()}`}
                        >

                          {task.priority || 'Medium'}

                        </span>

                        <span className="due-label">
                          {task.due || 'No deadline'}
                        </span>

                      </span>

                    </button>

                  ))}

                </div>

              )}

            </>

          )}

        </main>

      </div>

      {/* EMAIL APPROVAL MODAL */}

      {showDraft && draft && (

        <div className="modal-backdrop">

          <div className="draft-modal">

            <button
              className="modal-close"
              onClick={() => setShowDraft(false)}
            >
              ×
            </button>

            <span className="eyebrow">
              YOUR APPROVAL REQUIRED
            </span>

            <h2>Review Email Draft</h2>

            <p>
              Check the recipient and message.
              Nothing will be sent until you approve.
            </p>

            <label>To</label>

            <div className="draft-field">
              {draft.to || 'Not specified'}
            </div>

            <label>Subject</label>

            <div className="draft-field">
              {draft.subject || 'No subject'}
            </div>

            <label>Message</label>

            <textarea
              value={draft.body || ''}
              readOnly
              rows={7}
            />

            <div className="modal-actions">

              <button
                className="primary-action"
                onClick={approveDraft}
                disabled={
                  !draft.to ||
                  !draft.subject ||
                  !draft.body?.trim()
                }
              >
                Approve & Send
              </button>

              <button
                className="subtle-button"
                onClick={() => setShowDraft(false)}
              >
                Cancel
              </button>

            </div>

          </div>

        </div>

      )}

    </div>

  )

}


// ============================================
// NOTIFICATION PANEL COMPONENT
// ============================================

function NotificationPanel({
  notifications,
  unreadCount,
  loading,
  error,
  onClose,
  onReadAll,
  onOpen,
  onRefresh
}) {

  return (

    <div
      className="notification-panel"
      style={{
        position: 'absolute',
        top: 'calc(100% + 16px)',
        right: 0,
        width: 'min(390px, calc(100vw - 28px))',
        maxHeight: 'min(510px, calc(100vh - 110px))',
        overflowY: 'auto',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '13px',
        boxShadow: '0 12px 35px #0f172a20',
        zIndex: 100
      }}
    >

      <div
        style={{
          padding: '17px',
          borderBottom: '1px solid #e2e8f0',
          position: 'sticky',
          top: 0,
          background: '#ffffff',
          zIndex: 1
        }}
      >

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}
        >

          <h3 style={{ fontSize: '16px' }}>
            Notifications
          </h3>

          <button
            className="subtle-button"
            onClick={onClose}
            aria-label="Close notifications"
          >
            ×
          </button>

        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '9px',
            gap: '10px'
          }}
        >

          <span
            style={{
              color: '#64748b',
              fontSize: '12px'
            }}
          >

            {unreadCount} unread

          </span>

          <button
            className="dashboard-text-button"
            onClick={onReadAll}
            disabled={unreadCount === 0}
          >
            Mark all as read
          </button>

        </div>

      </div>

      {loading ? (

        <div
          className="dashboard-empty"
          style={{ padding: '24px' }}
        >
          Loading notifications...
        </div>

      ) : error ? (

        <div className="dashboard-empty">

          <p>{error}</p>

          <button
            className="subtle-button"
            onClick={onRefresh}
          >
            Retry
          </button>

        </div>

      ) : notifications.length === 0 ? (

        <div
          className="dashboard-empty"
          style={{ padding: '30px 15px' }}
        >

          <div className="dashboard-empty-icon">
            ✓
          </div>

          <h4>No New Notifications</h4>

          <p>
            New actionable email alerts will appear here.
          </p>

        </div>

      ) : (

        <div>

          {notifications.map(item => (

            <button
              key={item.id}
              onClick={() => onOpen(item)}
              style={{
                display: 'flex',
                width: '100%',
                textAlign: 'left',
                gap: '11px',
                padding: '16px',
                background: item.is_read
                  ? '#ffffff'
                  : '#f3f5ff',
                border: 'none',
                borderBottom: '1px solid #e9edf5'
              }}
            >

              <div
                style={{
                  width: '34px',
                  height: '34px',
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: '9px',
                  background: '#e0e7ff',
                  color: '#4f46e5'
                }}
              >
                ✦
              </div>

              <div
                style={{
                  flex: 1,
                  minWidth: 0
                }}
              >

                <strong
                  style={{
                    color: '#182338',
                    fontSize: '13px'
                  }}
                >

                  {item.title}

                </strong>

                <p
                  style={{
                    color: '#475569',
                    fontSize: '12px',
                    lineHeight: 1.6,
                    marginTop: '6px',
                    whiteSpace: 'pre-line',
                    overflowWrap: 'anywhere'
                  }}
                >

                  {item.message}

                </p>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    alignItems: 'center',
                    marginTop: '10px'
                  }}
                >

                  <span
                    className={`priority-tag ${String(
                      item.priority || 'medium'
                    ).toLowerCase()}`}
                  >

                    {item.priority || 'Medium'}

                  </span>

                  <span
                    style={{
                      fontSize: '10px',
                      color: '#64748b'
                    }}
                  >

                    {item.created_at

                      ? new Date(
                          item.created_at
                        ).toLocaleString()

                      : ''}

                  </span>

                </div>

              </div>

              {!item.is_read && (

                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#4f46e5',
                    flexShrink: 0,
                    marginTop: '6px'
                  }}
                />

              )}

            </button>

          ))}

        </div>

      )}

    </div>

  )

}


// ============================================
// DASHBOARD COMPONENT
// ============================================

function Dashboard({
  tasks,
  pendingTasks,
  completedTasks,
  dismissedTasks,
  emailStatus,
  monitoring,
  loadingTasks,
  onNavigate,
  onOpenTask
}) {

  const totalTasks = tasks.length

  const completionRate = totalTasks

    ? Math.round(
        completedTasks.length / totalTasks * 100
      )

    : 0

  const highPriorityTasks = pendingTasks.filter(
    task =>
      String(task.priority || '').toLowerCase() === 'high'
  )

  const deadlineTasks = pendingTasks.filter(task => {

    const due = String(task.due || '')
      .trim()
      .toLowerCase()

    return (
      due &&
      ![
        'not specified',
        'no deadline',
        'none',
        'n/a',
        'null',
        'na',
        'unknown'
      ].includes(due)
    )

  })

  const currentDate = new Date().toLocaleDateString(
    'en-IN',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }
  )

  const statistics = [
    {
      label: 'Total Email Tasks',
      value: totalTasks,
      icon: '✉',
      color: 'blue',
      view: 'inbox'
    },
    {
      label: 'Pending Tasks',
      value: pendingTasks.length,
      icon: '◷',
      color: 'orange',
      view: 'pending'
    },
    {
      label: 'Completed Tasks',
      value: completedTasks.length,
      icon: '✓',
      color: 'green',
      view: 'completed'
    },
    {
      label: 'Dismissed Tasks',
      value: dismissedTasks.length,
      icon: '−',
      color: 'gray',
      view: 'dismissed'
    }
  ]

  return (

    <div className="dashboard-page">

      <section className="dashboard-welcome">

        <div>

          <p className="dashboard-date">
            {currentDate}
          </p>

          <h2>Your Workspace</h2>

          <p className="welcome-description">

            Manage important emails, track deadlines,
            and stay organized with GoTec.AI.

          </p>

          <button
            className="dashboard-ai-button"
            onClick={() => onNavigate('chat')}
          >
            ✦ Open AI Assistant
          </button>

        </div>

        <div className="dashboard-connection">

          <span
            className={`connection-dot ${
              emailStatus === 'Connected'
                ? 'online'
                : 'offline'
            }`}
          />

          <div>

            <strong>Gmail Integration</strong>

            <p>{emailStatus}</p>

          </div>

        </div>

      </section>

      {/* STATISTICS */}

      <section className="dashboard-stats">

        {statistics.map(item => (

          <button
            key={item.view}
            className="dashboard-stat-card"
            onClick={() => onNavigate(item.view)}
          >

            <div
              className={`dashboard-stat-icon ${item.color}`}
            >

              {item.icon}

            </div>

            <span className="dashboard-stat-label">
              {item.label}
            </span>

            <strong className="dashboard-stat-value">
              {item.value}
            </strong>

            <span className="dashboard-stat-link">
              View Tasks →
            </span>

          </button>

        ))}

      </section>

      {/* ANALYTICS */}

      <div className="dashboard-analysis-grid">

        <section className="dashboard-card">

          <div className="dashboard-card-header">
            <h3>Task Completion</h3>
          </div>

          <div className="completion-chart">

            <div
              className="completion-ring"
              style={{
                background: `conic-gradient(
                  #10b981 ${completionRate}%,
                  #e2e8f0 0
                )`
              }}
            >

              <div className="completion-ring-center">

                <strong>{completionRate}%</strong>

                <span>Completed</span>

              </div>

            </div>

          </div>

          <div className="completion-details">

            <div>
              <span>Completed</span>
              <strong>{completedTasks.length}</strong>
            </div>

            <div>
              <span>Pending</span>
              <strong>{pendingTasks.length}</strong>
            </div>

            <div>
              <span>Dismissed</span>
              <strong>{dismissedTasks.length}</strong>
            </div>

          </div>

        </section>

        {/* PRIORITY ALERTS */}

        <section className="dashboard-card">

          <div className="dashboard-card-header">

            <h3>Priority Alerts</h3>

            <span className="dashboard-count">
              {highPriorityTasks.length}
            </span>

          </div>

          {highPriorityTasks.length === 0 ? (

            <div className="dashboard-empty">

              <div className="dashboard-empty-icon">✓</div>

              <h4>No Urgent Tasks</h4>

              <p>

                You have no pending high-priority email tasks.

              </p>

              {pendingTasks.length > 0 && (

                <button
                  className="dashboard-text-button"
                  onClick={() => onNavigate('pending')}
                >
                  View {pendingTasks.length} pending tasks →
                </button>

              )}

            </div>

          ) : (

            <div className="dashboard-alert-list">

              {highPriorityTasks.slice(0, 4).map(task => (

                <button
                  className="dashboard-alert-row"
                  key={task.id}
                  onClick={() => onOpenTask(task)}
                >

                  <span className="priority-indicator" />

                  <div>

                    <strong>{task.title}</strong>

                    <p>{task.due || 'No deadline'}</p>

                  </div>

                  <span className="dashboard-priority">
                    High
                  </span>

                </button>

              ))}

              {highPriorityTasks.length > 4 && (

                <button
                  className="dashboard-text-button"
                  onClick={() => onNavigate('pending')}
                >
                  View all pending tasks →
                </button>

              )}

            </div>

          )}

        </section>

      </div>

      {/* RECENT EMAIL ACTIVITY */}

      <div className="dashboard-bottom-grid">

        <section className="dashboard-card">

          <div className="dashboard-card-header">

            <h3>Recent Email Activity</h3>

            <button
              className="dashboard-text-button"
              onClick={() => onNavigate('inbox')}
            >
              View All →
            </button>

          </div>

          {loadingTasks && tasks.length === 0 ? (

            <div className="dashboard-empty">
              Loading email tasks...
            </div>

          ) : tasks.length === 0 ? (

            <div className="dashboard-empty">
              No email tasks detected yet.
            </div>

          ) : (

            <div className="dashboard-table-wrapper">

              <table className="dashboard-table">

                <thead>

                  <tr>
                    <th>Task</th>
                    <th>Priority</th>
                    <th>Status</th>
                  </tr>

                </thead>

                <tbody>

                  {tasks.slice(0, 5).map(task => (

                    <tr key={task.id}>

                      <td>

                        <button
                          className="dashboard-task-title"
                          onClick={() => onOpenTask(task)}
                        >
                          {task.title}
                        </button>

                      </td>

                      <td>

                        <span
                          className={`dashboard-badge ${String(
                            task.priority || 'medium'
                          ).toLowerCase()}`}
                        >

                          {task.priority || 'Medium'}

                        </span>

                      </td>

                      <td>

                        <span
                          className={`dashboard-badge ${
                            task.status || 'pending'
                          }`}
                        >

                          {task.status || 'pending'}

                        </span>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          )}

        </section>

        {/* TASK DEADLINES */}

        <section className="dashboard-card">

          <div className="dashboard-card-header">

            <h3>Task Deadlines</h3>

            <span className="dashboard-count">
              {deadlineTasks.length}
            </span>

          </div>

          {deadlineTasks.length === 0 ? (

            <div className="dashboard-empty">

              <div className="dashboard-empty-icon">
                ◷
              </div>

              <h4>No Pending Deadlines</h4>

              <p>
                Detected deadlines will appear here.
              </p>

            </div>

          ) : (

            <div className="dashboard-deadline-list">

              {deadlineTasks.slice(0, 4).map(task => (

                <button
                  className="dashboard-deadline-row"
                  key={task.id}
                  onClick={() => onOpenTask(task)}
                >

                  <div>

                    <strong>{task.title}</strong>

                    <p>
                      {task.priority || 'Medium'} Priority
                    </p>

                  </div>

                  <span>{task.due}</span>

                </button>

              ))}

              {deadlineTasks.length > 4 && (

                <button
                  className="dashboard-text-button"
                  onClick={() => onNavigate('pending')}
                >
                  View pending tasks →
                </button>

              )}

            </div>

          )}

        </section>

      </div>

      {/* MONITORING STATUS */}

      <section className="dashboard-system-status">

        <div>

          <span
            className={`connection-dot ${
              monitoring === 'Active'
                ? 'online'
                : 'offline'
            }`}
          />

          <strong>
            Background Email Monitoring
          </strong>

        </div>

        <span>{monitoring}</span>

        <button
          className="dashboard-text-button"
          onClick={() => onNavigate('settings')}
        >
          System Status →
        </button>

      </section>

    </div>

  )

}


// ============================================
// CHAT MESSAGES COMPONENT
// ============================================

function ChatMessages({
  messages,
  sending
}) {

  const chatContainerRef = useRef(null)

  useEffect(() => {

    const container = chatContainerRef.current

    if (container) {

      container.scrollTop = container.scrollHeight

    }

  }, [messages, sending])

  return (

    <div
      className="chat-messages"
      ref={chatContainerRef}
    >

      {messages.map((item, index) => (

        <div
          className={`chat-bubble ${item.role}`}
          key={index}
        >

          <span className="bubble-avatar">

            {item.role === 'user' ? 'You' : '✦'}

          </span>

          <div>

            <strong>

              {item.role === 'user'
                ? 'You'
                : 'GoTec.AI'}

            </strong>

            <div className="markdown-response">

              <ReactMarkdown disallowedElements={['img']}>

                {item.text}

              </ReactMarkdown>

            </div>

          </div>

        </div>

      ))}

      {sending && (

        <div className="typing-indicator">
          GoTec.AI is thinking…
        </div>

      )}

    </div>

  )

}


// ============================================
// CHAT INPUT COMPONENT
// ============================================

function ChatForm({
  message,
  setMessage,
  sendMessage,
  sending
}) {

  return (

    <form
      className="chat-form"
      onSubmit={sendMessage}
    >

      <input
        value={message}
        onChange={e => setMessage(e.target.value)}
        placeholder="Ask about emails or tasks…"
        disabled={sending}
      />

      <button
        type="submit"
        disabled={sending || !message.trim()}
        aria-label="Send message"
      >
        ↑
      </button>

    </form>

  )

}

export default App