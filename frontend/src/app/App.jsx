
import './App.css'
import { useEffect, useMemo, useState } from 'react'
import { PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import {
  Activity, ArrowDownWideNarrow, Bell, Check, ChevronDown, ChevronRight,
  CircleHelp, Command, FileText, Filter, LayoutGrid, ListTodo, Menu,
  MoreHorizontal, Plus, Search, Settings2, SlidersHorizontal,
  Tag, UserPlus, Users, X, Trash2, CalendarDays, Zap,
} from 'lucide-react'
import TaskEditor from './TaskEditor.jsx'
import { Avatar, AvatarStack, DndContext, KanbanColumn, Modal } from './BoardComponents.jsx'
import { apiRequest, getToken, setToken } from './api.js'

const columns = [
  { id: 'backlog', label: 'Backlog', color: 'gray' },
  { id: 'in-progress', label: 'In progress', color: 'violet' },
  { id: 'in-review', label: 'In review', color: 'cyan' },
  { id: 'done', label: 'Done', color: 'green' },
]

const statusNames = Object.fromEntries(columns.map((column) => [column.id, column.label]))
const emptyTasks = []

function toUiTask(task, board) {
  const column = board.columns.find((item) => item.id === task.column_id)
  const status = column?.name.toLowerCase().replace(/\s+/g, '-') || 'backlog'
  return {
    id: task.identifier,
    serverId: task.id,
    columnId: task.column_id,
    documentId: task.document_id,
    title: task.title,
    description: task.description || '',
    status,
    priority: task.priority[0].toUpperCase() + task.priority.slice(1),
    labels: task.labels || [],
    assignee: task.assignee_username || 'Unassigned',
    due: task.due_date ? new Date(task.due_date).toLocaleDateString() : '',
    comments: task.comment_count || 0,
    createdAt: task.created_at,
    updatedAt: task.updated_at,
  }
}

function AuthScreen({ onAuthenticated, error }) {
  const [mode, setMode] = useState('login')
  const [submitting, setSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setAuthError('')
    const form = new FormData(event.currentTarget)
    const payload = {
      email: String(form.get('email')).trim(),
      password: String(form.get('password')),
    }
    if (mode === 'register') payload.username = String(form.get('username')).trim()

    try {
      const result = await apiRequest(`/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: payload })
      setToken(result.token)
      onAuthenticated(result)
    } catch (requestError) {
      setAuthError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-screen">
      <form className="auth-panel" onSubmit={submit}>
        <div className="brand-row"><div className="brand-mark"><Zap size={17} fill="currentColor" /></div><span>sync<span className="brand-accent">-</span>deck</span></div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>Sign in to load your workspace from Sync Deck.</p>
        {(authError || error) && <div className="auth-error" role="alert">{authError || error}</div>}
        {mode === 'register' && <label>Username<input name="username" minLength="3" maxLength="50" autoComplete="username" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" minLength={mode === 'register' ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
        <button className="button button-primary" disabled={submitting}>{submitting ? 'Connecting...' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button className="auth-mode-toggle" type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setAuthError('') }}>
          {mode === 'login' ? 'New to Sync Deck? Create an account' : 'Already registered? Sign in'}
        </button>
      </form>
    </main>
  )
}

function WorkspaceSection({ section, boards, boardTasks, tasks, selectedBoard, workspaceName, username, onSelectBoard, onOpenTask }) {
  if (section === 'Projects') {
    return (
      <section className="section-page">
        <div className="section-page-heading">
          <div className="eyebrow">
            <span className="eyebrow-mark" /> 
            {workspaceName.toUpperCase()}
          </div>
          <h1>Projects</h1>
          <p>Choose a board to continue where your team left off.</p>
        </div>
        
        <div className="project-list">
          {boards.map((board, index) => 
            <button 
              className="project-row" key={board} 
              onClick={() => onSelectBoard(board)}
            >
              <span className={`project-icon mini-${index % 3}`}>
                <LayoutGrid size={17} />
              </span>
              <span className="project-row-copy">
                <b>{board}</b>
                <small>
                  {index === 0 ? 
                  'Product / Engineering' : index === 1 ? 
                  'Product strategy' : 
                  'Design systems'
                  }
                </small>
              </span>
              <span className="project-task-count">
                {(boardTasks[board] || []).length} tasks
              </span>
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </section>
    )
  }

  if (section === 'Activity') {
    return (
      <section className="section-page">
        <div className="section-page-heading">
          <div className="eyebrow">
            <span className="eyebrow-mark" /> 
                  {workspaceName.toUpperCase()}
          </div>
          <h1>Activity</h1>
          <p>A recent view of work across your workspace.</p>
        </div>
        <div className="workspace-activity">
          {tasks.length ? [...tasks]
            .sort((left, right) => new Date(right.updatedAt || right.createdAt) - new Date(left.updatedAt || left.createdAt))
            .map((task) => (
              <div className="workspace-activity-item" key={task.id}>
                <Avatar person={task.assignee} />
                <div>
                  <p><b>{task.assignee}</b> updated <button onClick={() => onOpenTask(task.id)}>{task.id} {task.title}</button></p>
                  <small>{task.updatedAt ? new Date(task.updatedAt).toLocaleString() : 'Recently'} · {selectedBoard}</small>
                </div>
              </div>
            )) : <p className="modal-copy">No task updates yet.</p>}
        </div>
      </section>
    )
  }

  const completed = tasks.filter((task) => task.status === 'done').length
  const active = tasks.filter((task) => task.status === 'in-progress').length
  return (
    <section className="section-page">
      <div className="section-page-heading">
        <div className="eyebrow">
          <span className="eyebrow-mark" /> 
          {workspaceName.toUpperCase()} / {section.toUpperCase()}
        </div>
        
        <h1>{section === 'My tasks' ? 'My tasks' : 'Good work starts here.'}</h1>
        <p>{section === 'My tasks' ? 'Tasks assigned to you across this board.' : 'A clear view of what your team is moving forward.'}</p>
      </div>
      
      <div className="overview-metrics">
        <div>
          <span>Open tasks</span><b>{tasks.length - completed}</b>
          <small>Across {boards.length} boards</small>
        </div>
        
        <div>
          <span>In progress</span>
          <b>{active}</b>
          <small>Moving this week</small>
        </div>
        <div>
          <span>Completed</span>
          <b>{completed}</b>
          <small>On this board</small>
        </div>
        <div>
          <span>Team members</span>
          <b>1</b>
          <small>{username}</small>
        </div>
      </div>
      <div className="overview-lower">
        <div className="overview-task-list">
          <div className="section-subheading">
            <h2>Recently updated</h2>
            <span>{tasks.length} tasks</span>
          </div>
          <div className="overview-task-items">
            {tasks.slice(0, 5).map((task) => 
            <button
              className="overview-task-row" 
              key={task.id} 
              onClick={() => onOpenTask(task.id)}>
                <span className="task-id">{task.id}</span>
                <b>{task.title}</b>
                <span className={`column-dot dot-${columns.find((column) => column.id === task.status)?.color || 'gray'}`} />
                  <small>{statusNames[task.status]}</small>
                  <Avatar person={task.assignee} small />
            </button>)}
          </div>
        </div>
        <div className="overview-board-list">
          <div className="section-subheading">
            <h2>Your boards</h2>
            <span>{boards.length}</span>
          </div>
          {boards.map((board, index) => 
            <button 
            className="overview-board-row" 
            key={board} 
            onClick={() => onSelectBoard(board)}>
              <span className={`project-icon mini-${index % 3}`}>
                <LayoutGrid size={15} />
              </span>
              <span>{board}</span>
              <ChevronRight size={14} />
          </button>)}
        </div>
      </div>
    </section>
  )
}

function App() {
  const [token, setAuthToken] = useState(getToken)
  const [boardRows, setBoardRows] = useState([])
  const boards = boardRows.map((board) => board.name)
  const [boardTasks, setBoardTasks] = useState({})
  const [boardDescriptions, setBoardDescriptions] = useState({})
  const [selectedBoard, setSelectedBoard] = useState('')
  const tasks = boardTasks[selectedBoard] || emptyTasks
  const [username, setUsername] = useState('')
  const members = username ? [{ name: username, initials: username.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(), color: 'green', role: 'Workspace member' }] : []
  const [workspaceName, setWorkspaceName] = useState('Workspace')
  const [workspaceId, setWorkspaceId] = useState(null)
  const [loading, setLoading] = useState(Boolean(getToken()))
  const [apiError, setApiError] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const [modal, setModal] = useState(null)
  const [query, setQuery] = useState('')
  const [filterPriority, setFilterPriority] = useState('All priorities')
  const [filterAssignee, setFilterAssignee] = useState('Everyone')
  const [activeSection, setActiveSection] = useState('Board')
  const [showFilters, setShowFilters] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showMobileNav, setShowMobileNav] = useState(false)
  const [toast, setToast] = useState('')
  const [comment, setComment] = useState('')
  const [comments, setComments] = useState({})
  const [taskActivity, setTaskActivity] = useState({})
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [boardName, setBoardName] = useState('')
  const [boardDescription, setBoardDescription] = useState('')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => {
    if (!token) return undefined
    let active = true
    async function loadWorkspace() {
      try {
        const { user } = await apiRequest('/auth/me')
        const workspaceResponse = await apiRequest('/workspaces')
        let currentWorkspace = workspaceResponse.workspaces[0]
        if (!currentWorkspace) {
          const created = await apiRequest('/workspaces', { method: 'POST', body: { name: 'Northstar Labs' } })
          currentWorkspace = created.workspace
        }
        const boardResponse = await apiRequest(`/boards/${currentWorkspace.id}`)
        let loadedBoards = boardResponse.boards
        if (!loadedBoards.length) {
          const created = await apiRequest(`/boards/${currentWorkspace.id}`, {
            method: 'POST',
            body: { name: 'Engineering Board', description: 'Plan, build, and ship together.' },
          })
          loadedBoards = [created.board]
        }
        const loadedTasks = {}
        for (const board of loadedBoards) {
          const taskResponse = await apiRequest(`/tasks/board/${board.id}`)
          loadedTasks[board.name] = taskResponse.tasks.map((task) => toUiTask(task, board))
        }
        if (!active) return
        setUsername(user.username)
        setWorkspaceName(currentWorkspace.name)
        setWorkspaceId(currentWorkspace.id)
        setBoardRows(loadedBoards)
        setBoardTasks(loadedTasks)
        setBoardDescriptions(Object.fromEntries(loadedBoards.map((board) => [board.name, board.description || ''])))
        setSelectedBoard((current) => loadedBoards.some((board) => board.name === current) ? current : loadedBoards[0]?.name || '')
        setBoardName((current) => loadedBoards.some((board) => board.name === current) ? current : loadedBoards[0]?.name || '')
        setBoardDescription(loadedBoards[0]?.description || '')
      } catch (error) {
        if (!active) return
        if (error.message.includes('401') || error.message.toLowerCase().includes('token')) {
          setToken(null)
          setAuthToken(null)
        }
        setApiError(error.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadWorkspace()
    return () => { active = false }
  }, [token])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const selectedTask = tasks.find((task) => task.id === selectedTaskId) || null
  useEffect(() => {
    if (!selectedTask?.serverId) return undefined
    let active = true
    Promise.all([
      apiRequest(`/tasks/${selectedTask.serverId}/comments`),
      apiRequest(`/tasks/${selectedTask.serverId}/activity`),
    ]).then(([{ comments: loadedComments }, { activity: loadedActivity }]) => {
      if (!active) return
      setComments((current) => ({
        ...current,
        [selectedTask.id]: loadedComments.map((item) => ({
          author: item.username || username,
          text: item.content,
          time: new Date(item.created_at).toLocaleString(),
        })),
      }))
      setTaskActivity((current) => ({ ...current, [selectedTask.id]: loadedActivity }))
    })
      .catch((error) => { if (active) setToast(error.message) })
    return () => { active = false }
  }, [selectedTask?.serverId, selectedTask?.id, username])
  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const matchesText = `${task.id} ${task.title} ${task.description}`.toLowerCase().includes(query.toLowerCase())
    const matchesPriority = filterPriority === 'All priorities' || task.priority === filterPriority
    const matchesAssignee = filterAssignee === 'Everyone' || task.assignee === filterAssignee
    const matchesSection = activeSection !== 'My tasks' || task.assignee === username
    return matchesText && matchesPriority && matchesAssignee && matchesSection
  }), [tasks, query, filterPriority, filterAssignee, activeSection, username])

  function setTasks(update) {
    setBoardTasks((current) => ({
      ...current,
      [selectedBoard]: typeof update === 'function' ? update(current[selectedBoard] || []) : update,
    }))
  }

  function updateTask(id, changes) {
    if ('assignee' in changes) return setToast('Task assignment is not available until workspace members can be loaded')
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...changes } : task))
    const task = tasks.find((item) => item.id === id)
    if (!task?.serverId) return
    if (changes.status && changes.status !== task.status) {
      const board = boardRows.find((item) => item.name === selectedBoard)
      const column = board?.columns.find((item) => item.name.toLowerCase().replace(/\s+/g, '-') === changes.status)
      if (!column) return setToast('That workflow column is not available on this board')
      apiRequest(`/tasks/${task.serverId}/move`, { method: 'PATCH', body: { columnId: column.id, position: 1000 } })
        .catch((error) => setToast(error.message))
      return
    }
    const payload = {}
    if ('title' in changes) payload.title = changes.title
    if ('description' in changes) payload.description = changes.description
    if ('priority' in changes) payload.priority = changes.priority.toLowerCase()
    if (Object.keys(payload).length) {
      apiRequest(`/tasks/${task.serverId}`, { method: 'PATCH', body: payload })
        .catch((error) => setToast(error.message))
    }
  }

  function deleteTask(id) {
    const task = tasks.find((item) => item.id === id)
    setTasks((current) => current.filter((task) => task.id !== id))
    setSelectedTaskId((current) => current === id ? null : current)
    setToast(`${id} deleted`)
    if (task?.serverId) apiRequest(`/tasks/${task.serverId}`, { method: 'DELETE' }).catch((error) => setToast(error.message))
  }

  async function createTask(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    if (!title) return
    const board = boardRows.find((item) => item.name === selectedBoard)
    const status = String(form.get('status') || 'backlog')
    const column = board?.columns.find((item) => item.name.toLowerCase().replace(/\s+/g, '-') === status)
    if (!board || !column) return setToast('A workflow column is required to create a task')
    try {
      const { task } = await apiRequest('/tasks', {
        method: 'POST',
        body: {
          boardId: board.id,
          columnId: column.id,
          title,
          description: String(form.get('description') || ''),
          priority: String(form.get('priority') || 'Medium').toLowerCase(),
        },
      })
      const newTask = toUiTask(task, board)
      setTasks((current) => [newTask, ...current])
      setModal(null)
      setToast(`${newTask.id} created`)
    } catch (error) {
      setToast(error.message)
    }
  }

  function handleDragEnd(event) {
    const taskId = event.active.id
    const targetStatus = event.over?.id
    if (targetStatus && columns.some((column) => column.id === targetStatus)) {
      const task = tasks.find((item) => item.id === taskId)
      if (task && task.status !== targetStatus) {
        updateTask(taskId, { status: targetStatus })
        setToast(`${taskId} moved to ${statusNames[targetStatus]}`)
      }
    }
  }

  async function addComment(event) {
    event.preventDefault()
    if (!selectedTask || !comment.trim()) return
    try {
      const { comment: created } = await apiRequest(`/tasks/${selectedTask.serverId}/comments`, {
        method: 'POST',
        body: { content: comment.trim() },
      })
      setComments((current) => ({ ...current, [selectedTask.id]: [...(current[selectedTask.id] || []), { author: username, text: created.content, time: 'Just now' }] }))
      setTasks((current) => current.map((task) => task.id === selectedTask.id ? { ...task, comments: (task.comments || 0) + 1 } : task))
      setComment('')
    } catch (error) {
      setToast(error.message)
    }
  }

  function selectNavigation(section) {
    setActiveSection(section)
    setShowMobileNav(false)
  }

  function selectBoard(board) {
    setSelectedBoard(board)
    setBoardName(board)
    setBoardDescription(boardDescriptions[board] || '')
    selectNavigation('Board')
  }

  async function createBoard(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') || '').trim()
    const description = String(form.get('description') || '')
    if (!name || boards.includes(name)) return setToast('Choose a unique board name')
    try {
      const { board } = await apiRequest(`/boards/${workspaceId}`, {
        method: 'POST',
        body: { name, description },
      })
      setBoardRows((current) => [...current, board])
      setBoardTasks((current) => ({ ...current, [board.name]: [] }))
      setBoardDescriptions((current) => ({ ...current, [board.name]: board.description || '' }))
      setSelectedBoard(board.name)
      setBoardName(board.name)
      setBoardDescription(board.description || '')
      setActiveSection('Board')
      setModal(null)
      setToast('Board created')
    } catch (error) {
      setToast(error.message)
    }
  }

  function closeSearch() {
    setShowSearch(false)
    setQuery('')
  }

  const nav = [
    { label: 'Overview', icon: LayoutGrid }, { label: 'My tasks', icon: ListTodo },
    { label: 'Projects', icon: FileText }, { label: 'Activity', icon: Activity },
  ]

  if (!token) return <AuthScreen error={apiError} onAuthenticated={(result) => { setUsername(result.user.username); setLoading(true); setApiError(''); setAuthToken(result.token) }} />
  if (loading) return <main className="auth-screen"><p className="auth-loading">Loading your workspace...</p></main>
  if (apiError) return (
    <main className="auth-screen">
      <section className="auth-panel">
        <div className="brand-row"><div className="brand-mark"><Zap size={17} fill="currentColor" /></div><span>sync<span className="brand-accent">-</span>deck</span></div>
        <h1>Could not reach your workspace</h1>
        <p className="auth-error" role="alert">{apiError}</p>
        <button className="button button-primary" onClick={() => { setToken(null); setAuthToken(null); setApiError('') }}>Sign out</button>
      </section>
    </main>
  )

  return (
    <div className="app-shell">
      {showMobileNav && 
        <button 
          className="mobile-scrim" 
          aria-label="Close navigation" 
          onClick={() => setShowMobileNav(false)} 
        />
      }

      <aside className={`sidebar${showMobileNav ? ' sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark">
            <Zap size={17} fill="currentColor" />
          </div>
          <span>sync<span className="brand-accent">-</span>deck</span>
        </div>

        <button 
          className="workspace-switcher" 
          onClick={() => setToast(`${workspaceName} workspace`)}
        >
          <span className="workspace-avatar">{workspaceName.slice(0, 1).toUpperCase()}</span>
          <span className="workspace-name"><b>{workspaceName}</b>
          <small>Free workspace</small>
          </span><ChevronDown size={15} />
        </button>

        <nav 
          className="primary-nav"
          aria-label="Primary navigation">
            {nav.map(({ label, icon: Icon }) => 
              <button key={label} 
              className={`nav-item${activeSection === label ? ' nav-active' : ''}`} 
              onClick={() => selectNavigation(label)}>
                <Icon size={16} />
                <span>{label}</span>
                  {label === 'My tasks' && <span className="nav-count">3
                </span>
              }
              </button>
            )}
        </nav>

        <div className="sidebar-section-heading">
          <span>Workspace</span>
          <button 
            className="icon-button" 
            title="Add board" 
            onClick={() => setModal({ type: 'board' })}>
              <Plus size={15} />
          </button>
        </div>
        
        <div className="board-nav">
          {boards.map((board, index) => 
            <button key={board} 
              className={`nav-item board-nav-item${selectedBoard === board ? ' nav-active' : ''}`} 
              onClick={() => selectBoard(board)}>
                <span className={`board-mini-icon mini-${index % 3}`}>
                  <LayoutGrid size={13} />
                </span>
                <span>{board}</span>
                {index === 0 && 
                  <span className="board-presence-dot" />
                }
            </button>
          )}
        </div>

        <div className="sidebar-spacer" />

        <div className="sidebar-bottom-nav">
          <button 
            className="nav-item" 
            onClick={() => setModal({ type: 'settings' })}>
              <Settings2 size={16} />
              <span>Settings</span>
          </button>
          <button 
            className="nav-item" 
            onClick={() => setToast('Help center coming soon')}>
            <CircleHelp size={16} />
            <span>Help & docs</span>
          </button>
        </div>
        <button 
          className="profile-row" 
          onClick={() => setModal({ type: 'profile' })}>
            <Avatar person={username} />
            <span>
              <b>{username}</b>
              <small>
                <i className="online-dot" /> Online
              </small>
            </span>
            <MoreHorizontal size={17} />
          </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button 
            className="icon-button mobile-menu" 
            onClick={() => setShowMobileNav(true)} 
            aria-label="Open navigation">
              <Menu size={19} />
          </button>
          
          <div className="breadcrumbs">
            <span>{workspaceName}</span>
            <ChevronRight size={13} />
            <span>Projects</span>
            <ChevronRight size={13} />
            <b>{selectedBoard}</b>
          </div>

          <div className="topbar-actions">
            <button 
              className="topbar-search" 
              onClick={() => setShowSearch(true)}>
                <Search size={14} />
                <span>Search</span>
                <kbd><Command size={11} /> K</kbd>
            </button>
            <button 
              className="icon-button notification-button" 
              onClick={() => setNotificationsOpen((value) => !value)} 
              aria-label="Notifications">
                <Bell size={17} />
                <i />
            </button>
            <Avatar person={username} />
          </div>
          
          {notificationsOpen && <div className="notification-popover">
            <div className="popover-heading">
              <b>Activity</b>
              <span>Recent updates</span>
            </div>
            <div className="notification-item">
              <Avatar person="Jordan Lee" small />
              <p>
                <b>Jordan</b> moved <b>SYN-106</b> to review
                <small>12 minutes ago</small>
              </p>
            </div>
            <div className="notification-item">
              <Avatar person="Morgan Patel" small />
              <p>
                <b>Morgan</b> commented on <b>SYN-101</b>
                <small>1 hour ago</small>
              </p>
            </div>
            <button className="popover-footer" onClick={() => { setNotificationsOpen(false); selectNavigation('Activity') }}>
              View activity
              <ChevronRight size={14} />
            </button>
          </div>}
        </header>

        {activeSection !== 'Board' && 
        activeSection !== 'My tasks' && 
          <WorkspaceSection 
            section={activeSection} 
            boards={boards} 
            boardTasks={boardTasks} 
            tasks={tasks} 
            selectedBoard={selectedBoard}
            workspaceName={workspaceName}
            username={username}
            onSelectBoard={selectBoard} 
            onOpenTask={(id) => {
              if (tasks.some((task) => task.id === id)) 
                setSelectedTaskId(id); 
              else { 
                selectBoard('Engineering Board'); 
                setSelectedTaskId(id) 
              } 
            }} 
          />
        }

        <div className={`board-page${activeSection !== 'Board' && activeSection !== 'My tasks' ? ' board-page-hidden' : ''}`}>
          <section className="board-heading">
            <div className="board-heading-left">
              <div className="eyebrow">
                <span className="eyebrow-mark" /> PRODUCT / ENGINEERING</div>
                <div className="board-title-line">
                  <h2>{boardName}</h2>
                  <button 
                    className="icon-button" 
                    title="Board settings" 
                    onClick={() => setModal({ type: 'settings' })}>
                      <MoreHorizontal size={19} />
                  </button>
                </div>
                <p>{boardDescription}</p>
              </div>

            <div className="board-heading-actions">
              <AvatarStack people={members.slice(0, 4)} />
              <button 
                className="button button-subtle invite-button" 
                onClick={() => setModal({ type: 'invite' })}>
                  <UserPlus size={14} /> Invite
                </button>
              <span className="action-divider" />
              <button 
                className="icon-button" title="Search tasks" 
                onClick={() => setShowSearch(true)}>
                  <Search size={17} />
              </button>

              <button 
                className={`icon-button${showFilters ? ' selected' : ''}`} 
                title="Filter tasks" 
                onClick={() => setShowFilters((value) => !value)}>
                  <Filter size={16} />
              </button>

              <button 
                className="icon-button" 
                title="Sort tasks" 
                onClick={() => { setTasks((current) => [...current].reverse()); setToast('Task order updated') }}>
                  <ArrowDownWideNarrow size={16} />
              </button>

              <button 
                className="button button-primary" 
                onClick={() => setModal({ type: 'task', status: 'backlog' })}>
                  <Plus size={15} /> New task
              </button>
            </div>
          </section>

          <section className="board-toolbar">
            <div className="board-view-tabs">
              <button className="view-tab active">
                <LayoutGrid size={14} />
                 Board
              </button>
              <button className="view-tab" onClick={() => setToast('List view is coming soon')}>
                <ListTodo size={14} />
                List
              </button>
              <button className="view-tab" onClick={() => setToast('Timeline view is coming soon')}>
                <Activity size={14} />
                Timeline
              </button>
            </div>

            <div className="board-toolbar-right">
              <span className="last-updated">
                <span className="local-dot" /> 
                  Server board
                </span>
                <button 
                  className="toolbar-text-button" 
                  onClick={() => setShowFilters((value) => !value)}>
                  <SlidersHorizontal size={14} /> 
                  Filter
                  {filterPriority !== 'All priorities' || 
                  filterAssignee !== 'Everyone' ? <
                    span className="filter-active-dot" /> : null}
                </button>
              </div>
          </section>
          {showFilters && 
            <div className="filter-row">
              <span>Filter by</span>
              <label>
                <Tag size={13} />
                <select 
                  value={filterPriority} 
                  onChange={(event) => setFilterPriority(event.target.value)}>
                <option>All priorities</option>
                
                {['Urgent', 'High', 'Medium', 'Low'].map((priority) => 
                  <option key={priority}>
                    {priority}
                  </option>
                )}
                </select>
              </label>
              
              <label>
                <Users size={13} />
                <select 
                  value={filterAssignee} 
                  onChange={(event) => setFilterAssignee(event.target.value)}>
                  <option>Everyone</option>
                  {members.map((member) => 
                    <option key={member.name}>
                      {member.name}
                    </option>
                  )}
                </select>
              </label>

              <button 
                className="clear-filters" 
                onClick={() => { 
                  setFilterPriority('All priorities'); 
                  setFilterAssignee('Everyone') 
                }}
              >Clear filters</button>
            </div>
          }
          <DndContext 
            sensors={sensors} 
            onDragEnd={handleDragEnd}>
              <div className="kanban-board">
                {columns.map((column) => 
                <KanbanColumn 
                  key={column.id} 
                  column={column} 
                  tasks={visibleTasks.filter((task) => task.status === column.id)} 
                  onOpen={(task) => setSelectedTaskId(task.id)} 
                  onDelete={deleteTask} 
                  onAdd={(status) => setModal({ type: 'task', status })} 
                />)}
              </div>
          </DndContext>

          <footer className="board-footer">
            <span>
              <span className="live-dot" /> Changes sync with the server</span>
              <span>{visibleTasks.length} tasks 
                <span className="footer-separator">·</span>
                Updated just now
            </span>
          </footer>
        </div>
      </main>

      {selectedTask && 
        <div 
          className="drawer-scrim" 
          onMouseDown={(event) => 
            event.target === event.currentTarget && 
            setSelectedTaskId(null)}>
              <aside 
                className="task-drawer" 
                role="dialog" 
                aria-modal="true" 
                aria-label={`Task ${selectedTask.id}`}>
                  <header className="drawer-topbar">
                    <div className="drawer-breadcrumb">
                      <button onClick={() => setSelectedTaskId(null)}>
                        {selectedBoard}
                      </button>
                      <ChevronRight size={13} />
                      <span>{selectedTask.id}</span>
                    </div>

                    <div className="drawer-actions">
                      <button 
                        className="icon-button" 
                        title="Delete task" 
                        onClick={() => deleteTask(selectedTask.id)}>
                          <Trash2 size={15} />
                      </button>
                      
                      <button 
                        className="icon-button" 
                        title="Close task" 
                        onClick={() => setSelectedTaskId(null)}>
                          <X size={17} />
                      </button>
                    </div>
                  </header>

                <div className="drawer-content">
                  <div className="task-title-edit">
                    <span className="task-id-large">{selectedTask.id}</span>
                    <input 
                      aria-label="Task title" 
                      value={selectedTask.title} 
                      onChange={(event) => 
                        updateTask(selectedTask.id, 
                        { title: event.target.value }
                      )} 
                    />
                  </div>
                  
                  <div className="task-properties">
                    <label className="property-control">
                      <span>Status</span>
                      <select 
                        value={selectedTask.status} 
                        onChange={(event) => 
                          updateTask(selectedTask.id, 
                          { status: event.target.value }
                        )}
                      >
                        {columns.map((column) => 
                          <option 
                            value={column.id} 
                            key={column.id}>
                              {column.label}
                          </option>
                        )}
                      </select>
                    </label>
                    
                    <label className="property-control">
                      <span>Priority</span>
                      <select 
                        value={selectedTask.priority} 
                        onChange={(event) => 
                          updateTask(selectedTask.id, 
                          { priority: event.target.value }
                        )}
                      >
                        {['Urgent', 'High', 'Medium', 'Low'].map((priority) => 
                        <option key={priority}>{priority}</option>)}
                      </select>
                    </label>
                    
                    <label className="property-control">
                      <span>Assignee</span>
                      <div className="property-value">{selectedTask.assignee}</div>
                    </label>
                    
                    <div className="property-control">
                      <span>Due date</span>
                      <div className="property-value">
                        <CalendarDays size={14} />
                        {selectedTask.due || 'No date'}
                      </div>
                    </div>
                  </div>
                  
                  <label className="description-field">
                    <span>Description</span>
                    <textarea 
                      rows="3" 
                      placeholder="Add a description..." 
                      value={selectedTask.description} 
                      onChange={(event) => 
                        updateTask(selectedTask.id, 
                        { description: event.target.value }
                      )} 
                    />
                  </label>

                  <div className="detail-labels">
                    <span>Labels</span>
                    <div>
                      {selectedTask.labels.map((label) => 
                        <span className="task-label" key={label}>
                          {label}
                        </span>
                      )}
                    </div>
                  </div>

                  <TaskEditor task={selectedTask} username={username} />

                  <section className="activity-section">
                    <div className="activity-heading">
                      <h3>Activity</h3>
                      <span className="activity-filter-label">
                        <Activity size={13} /> 
                        Recent activity
                      </span>
                    </div>
                    
                    <div className="timeline">
                  {(taskActivity[selectedTask.id] || []).filter((item) => item.action !== 'comment.created').map((item) => (
                    <div className="timeline-entry" key={item.id}>
                      <Avatar person={item.username || 'Sync Deck'} small />
                      <div>
                        <p><b>{item.username || 'Sync Deck'}</b> {item.action.replace('task.', '').replaceAll('.', ' ')}</p>
                        <time>{new Date(item.created_at).toLocaleString()}</time>
                      </div>
                    </div>
                  ))}
                  {(comments[selectedTask.id] || []).map((item, index) => 
                    <div className="timeline-entry" key={`${item.time}-${index}`}>
                      <Avatar person={item.author} small />
                      <div>
                        <p><b>{item.author}</b> commented</p><blockquote>{item.text}</blockquote><time>{item.time}</time>
                      </div>
                    </div>
                  )}
                </div>
                
                <form 
                  className="comment-form" 
                  onSubmit={addComment}>
                    <Avatar person={username} small />
                    <input 
                      value={comment} 
                      onChange={(event) => setComment(event.target.value)} 
                      placeholder="Leave a comment..." 
                      aria-label="Comment" 
                    />
                    <button 
                      className="button button-primary" 
                      disabled={!comment.trim()}>
                        Send
                    </button>
                </form>
              </section>
            </div>
        </aside>
      </div>
      }

      {modal?.type === 'task' && 
        <Modal 
          title="Create task" 
          onClose={() => setModal(null)}>
            <form 
              className="modal-form" 
              onSubmit={createTask}>
                <label>
                  Task title
                  <input 
                    name="title" 
                    placeholder="What needs to be done?" 
                    autoFocus required
                  />
                </label>
                <label>
                  Description
                  <textarea 
                    name="description" 
                    placeholder="Add context for your team..." 
                    rows="3" 
                  />
                </label>
                
                <div className="form-two-col">
                  <label>
                    Status
                    <select 
                      name="status" 
                      defaultValue={modal.status || 'backlog'}>
                        {columns.map((column) => 
                          <option value={column.id} 
                          key={column.id}>
                            {column.label}
                          </option>
                        )}
                    </select>
                  </label>
                  <label>
                    Priority
                    <select 
                      name="priority" 
                      defaultValue="Medium">
                        {['Urgent', 'High', 'Medium', 'Low'].map((item) => 
                          <option key={item}>
                            {item}
                          </option>
                        )}
                    </select>
                  </label>
                </div>
                
                <div className="modal-form-actions">
                  <button 
                    type="button" 
                    className="button button-subtle" 
                    onClick={() => setModal(null)}>Cancel
                  </button>
                  <button className="button button-primary">
                    <Plus size={14} /> 
                    Create task
                  </button>
                </div>
            </form>
        </Modal>
      }

      {modal?.type === 'invite' && 
        <Modal 
          title={`Invite to ${workspaceName}`}
          onClose={() => setModal(null)}>
            <p className="modal-copy">Workspace invitations are not available in the API yet.</p>
            <div className="member-list-heading">
              Signed-in user
              <span>{members.length}</span>
            </div>
            <div className="member-list">
              {members.map((member) => 
              <div className="member-row" key={member.name}>
                <Avatar person={member.name} />
                <span>
                  <b>{member.name}</b>
                  <small>{member.role}</small>
                </span>
                <span className="member-online">
                  <i className="online-dot" />
                   Active
                </span>
              </div>)}
            </div>
        </Modal>
      }
      {modal?.type === 'settings' && 
        <Modal 
          title="Board settings" 
          onClose={() => setModal(null)}>
            <form 
              className="modal-form" 
              onSubmit={(event) => { 
                event.preventDefault()
                setToast('The API does not support editing boards yet')
              }}>
                  <label>Board name
                    <input name="boardName" defaultValue={boardName} />
                  </label>
                  <label>Description
                    <input name="description" defaultValue={boardDescription} />
                  </label>
                  
                  <div className="settings-columns">
                    <span>Workflow columns</span>
                    {columns.map((column) => 
                      <div className="settings-column-row" key={column.id}>
                        <span className={`column-dot dot-${column.color}`} />
                          {column.label}
                          <Check size={14} />
                      </div>
                    )}
                  </div>
                  
                  <div className="modal-form-actions">
                    <button 
                      type="button" className="button button-subtle" 
                      onClick={() => setModal(null)}>
                        Cancel
                    </button>
                    <button className="button button-primary">
                      Save changes
                    </button>
                  </div>
            </form>
        </Modal>
      }
      {modal?.type === 'board' && 
        <Modal 
          title="Create a board" 
          onClose={() => setModal(null)}>
            <form className="modal-form" onSubmit={createBoard}>

            <label>Board name
              <input 
                name="name" 
                placeholder="e.g. Mobile app"
                required autoFocus />
            </label>
            <label>Description
              <input 
                name="description" 
                placeholder="What is this board for?" />
            </label>
            <div className="modal-form-actions">
              <button type="button" className="button button-subtle" onClick={() => setModal(null)}>Cancel</button>
              <button className="button button-primary"><Plus size={14} /> Create board</button>
            </div>
          </form>
        </Modal>
      }
      {modal?.type === 'profile' && 
        <Modal 
          title="Your profile" 
          onClose={() => setModal(null)}>
            <form 
              className="modal-form" 
              onSubmit={(event) => { 
                event.preventDefault()
                setToken(null)
                setAuthToken(null)
                setBoardRows([])
                setBoardTasks({})
                setUsername('')
                setModal(null)
            }}>
              
            <label>Signed in as
              <input value={username} readOnly />
            </label>
            
            <div className="modal-form-actions">
              <button className="button button-primary" type="submit">
                Sign out
              </button>
            </div>
          </form>
        </Modal>
      }

      {showSearch && 
        <div 
          className="search-overlay" 
          onMouseDown={(event) => 
            event.target === event.currentTarget && closeSearch()
          }>
            <div className="search-dialog">
              <div className="search-input-row">
                <Search size={18} />
                <input 
                  autoFocus 
                  placeholder="Search tasks by name or ID..." 
                  value={query} 
                  onChange={(event) => setQuery(event.target.value)} 
                  onKeyDown={(event) => event.key === 'Escape' && closeSearch()} />
                <kbd>ESC</kbd>
                <button className="icon-button" onClick={closeSearch} aria-label="Close search">
                  <X size={16} />
                </button>
              </div>
              <div className="search-results-label">
                {query ? `${visibleTasks.length} matching tasks` : 'Tasks in this board'}
              </div>
              <div className="search-results">
                {visibleTasks.slice(0, 6).map((task) => (
                  <button 
                    className="search-result" 
                    key={task.id} 
                    onClick={() => { setSelectedTaskId(task.id); closeSearch() }}
                  >
                    <span className="search-result-icon">
                      <FileText size={15} />
                    </span>
                    <span>
                      <b>{task.title}</b>
                      <small>
                        {task.id} <span>·</span> {statusNames[task.status]}
                      </small>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                ))}
                {visibleTasks.length === 0 && (
                  <div className="search-empty">No tasks match that search.</div>
                )}
              </div>
              <div className="search-hint">
                <span><kbd>↵</kbd> Open task</span>
                <span><kbd>ESC</kbd> Close</span>
              </div>
            </div>
          </div>
        }
      {toast && 
        <div className="toast">
          <Check size={15} />
          {toast}
        </div>
      }
    </div>
  )
}

export default App
