
import './App.css'
import { useEffect, useMemo, useState } from 'react'
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import {
  Activity, ArrowDownWideNarrow, Bell, Check, ChevronDown, ChevronRight,
  CircleHelp, Command, FileText, Filter, LayoutGrid, ListTodo, Menu,
  MoreHorizontal, Plus, Search, Settings2, SlidersHorizontal,
  Tag, UserPlus, Users, X, Trash2, MessageSquare, CalendarDays, GripVertical, Zap,
} from 'lucide-react'
import TaskEditor from './TaskEditor.jsx'

const columns = [
  { id: 'backlog', label: 'Backlog', color: 'gray' },
  { id: 'in-progress', label: 'In progress', color: 'violet' },
  { id: 'in-review', label: 'In review', color: 'cyan' },
  { id: 'done', label: 'Done', color: 'green' },
]

const members = [
  { name: 'Avery Chen', initials: 'AC', color: 'violet', role: 'Lead engineer' },
  { name: 'Sam Rivera', initials: 'SR', color: 'cyan', role: 'Product designer' },
  { name: 'Jordan Lee', initials: 'JL', color: 'orange', role: 'Frontend engineer' },
  { name: 'Morgan Patel', initials: 'MP', color: 'pink', role: 'Backend engineer' },
  { name: 'You', initials: 'YO', color: 'green', role: 'Workspace member' },
]

const initialTasks = [
  { id: 'SYN-101', 
    title: 'Design database schema', 
    description: 'Map the core entities for workspaces, boards, tasks, and collaborative documents.', 
    status: 'backlog', 
    priority: 'High', 
    labels: ['Architecture', 'Backend'], 
    assignee: 'Morgan Patel', 
    due: 'Dec 12', comments: 4 
  },
  { id: 'SYN-102', 
    title: 'Implement user authentication', 
    description: 'Add secure sign-in and workspace-level access controls.', 
    status: 'backlog', 
    priority: 'Urgent', 
    labels: ['Security'], 
    assignee: 'Avery Chen', 
    due: 'Dec 16', comments: 7 
  },
  { id: 'SYN-103', 
    title: 'Configure Redis Pub/Sub', 
    description: 'Evaluate a message channel for presence and activity events.', 
    status: 'backlog', 
    priority: 'Medium', 
    labels: ['Infrastructure'], 
    assignee: 'Morgan Patel', 
    comments: 2 
  },
  { id: 'SYN-104', 
    title: 'Build collaborative Monaco editor', 
    description: 'Bring the shared document experience into every task.', 
    status: 'in-progress', 
    priority: 'High', 
    labels: ['Editor', 'Frontend'], 
    assignee: 'Jordan Lee', 
    due: 'Dec 09', 
    comments: 8 
  },
  { id: 'SYN-105', 
    title: 'Implement Yjs document synchronization', 
    description: 'Connect task-scoped Yjs documents and expose connection state.', 
    status: 'in-progress', 
    priority: 'Urgent', 
    labels: ['Collaboration'], 
    assignee: 'Avery Chen', 
    due: 'Dec 10', 
    comments: 5 
  },
  { id: 'SYN-106', 
    title: 'Create workspace navigation', 
    description: 'Make it effortless to move between teams, projects, and boards.', 
    status: 'in-review', 
    priority: 'Medium', 
    labels: ['Navigation', 'Frontend'], 
    assignee: 'Sam Rivera', 
    due: 'Dec 08', 
    comments: 3 
  },
  { id: 'SYN-107', 
    title: 'Initialize project architecture', 
    description: 'Set up the application foundation and core development workflow.', 
    status: 'done', 
    priority: 'Low', 
    labels: ['Setup'], 
    assignee: 'Jordan Lee', 
    comments: 2 
  },
  { id: 'SYN-108', 
    title: 'Set up Docker development environment', 
    description: 'Make local onboarding predictable across the team.', 
    status: 'done', 
    priority: 'Medium', 
    labels: ['Infrastructure'], 
    assignee: 'Morgan Patel', 
    comments: 6 
  },
]

const boardNames = ['Engineering Board', 'Product Roadmap', 'Design System']
const boardTaskTemplates = {
  'Engineering Board': initialTasks,
  'Product Roadmap': [
    { id: 'SYN-201', 
      title: 'Map the onboarding journey', 
      description: 'Find the shortest path from invite to first shipped task.', 
      status: 'backlog', 
      priority: 'High', 
      labels: ['Research'], 
      assignee: 'Sam Rivera', 
      comments: 3 
    },
    { id: 'SYN-202', 
      title: 'Prioritize workspace templates', 
      description: 'Define useful starting points for new teams.', 
      status: 'backlog', 
      priority: 'Medium', 
      labels: ['Product'], 
      assignee: 'Avery Chen', 
      comments: 1 
    },
    { id: 'SYN-203', 
      title: 'Prototype project activity feed', 
      description: 'Bring the latest work into one focused stream.', 
      status: 'in-progress', 
      priority: 'High', 
      labels: ['Discovery'], 
      assignee: 'Sam Rivera', 
      comments: 5 
    },
    { id: 'SYN-204', 
      title: 'Validate team invite flow', 
      description: 'Test onboarding with a small group of early teams.', 
      status: 'in-review', 
      priority: 'Medium', 
      labels: ['Research'], 
      assignee: 'Jordan Lee', 
      comments: 2 
    },
  ],
  'Design System': [
    { id: 'SYN-301', 
      title: 'Define semantic color tokens', 
      description: 'Align status and interaction colors across the product.', 
      status: 'backlog', 
      priority: 'Medium', 
      labels: ['Tokens'], 
      assignee: 'Sam Rivera', 
      comments: 2 
    },
    { id: 'SYN-302', 
      title: 'Build accessible form controls', 
      description: 'Standardize validation, focus, and disabled states.', 
      status: 'in-progress', 
      priority: 'High', 
      labels: ['Components'], 
      assignee: 'Jordan Lee', 
      comments: 4 },
    { id: 'SYN-303', 
      title: 'Document spacing scale', 
      description: 'Publish the layout rhythm for application surfaces.', 
      status: 'done', 
      priority: 'Low', 
      labels: ['Documentation'], 
      assignee: 'Avery Chen', 
      comments: 1 },
  ],
}

const statusNames = Object.fromEntries(columns.map((column) => [column.id, column.label]))
const emptyTasks = []
const storageKey = 'sync-deck-workspace-v2'

function readWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return {
        boards: Array.isArray(saved.boards) ? saved.boards : boardNames,
        selectedBoard: typeof saved.selectedBoard === 'string' ? saved.selectedBoard : boardNames[0],
        boardTasks: { ...boardTaskTemplates, ...(saved.boardTasks || {}) },
        boardDescriptions: { 'Engineering Board': 'Plan, build, and ship together.', ...(saved.boardDescriptions || {}) },
      }
    }
    const oldTasks = JSON.parse(localStorage.getItem('sync-deck-board-v1'))
    return { 
      boards: boardNames, 
      selectedBoard: boardNames[0], 
      boardTasks: { ...boardTaskTemplates, ...(Array.isArray(oldTasks) ? { [boardNames[0]]: oldTasks } : {}) }, 
      boardDescriptions: { 'Engineering Board': 'Plan, build, and ship together.' } 
    }
  } catch {
    return { 
      boards: boardNames, 
      selectedBoard: boardNames[0], 
      boardTasks: boardTaskTemplates, 
      boardDescriptions: { 'Engineering Board': 'Plan, build, and ship together.' } }
  }
}

function Avatar({ person, small = false }) {
  const member = members.find((item) => item.name === person) || { name: person || 'Unassigned', initials: '--', color: 'gray' }
  return <span className={`avatar avatar-${member.color}${small ? ' avatar-small' : ''}`} title={member.name}>{member.initials}</span>
}

function AvatarStack({ people, limit = 4 }) {
  return (
    <div className="avatar-stack">
      {people.slice(0, limit).map((person) => 
        <Avatar key={person.name} person={person.name} />
      )}
      {people.length > limit && 
        <span className="avatar avatar-overflow">+{people.length - limit}
        </span>
      }
    </div>
  )
}

function TaskCard({ task, onOpen, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id, data: { task } })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
  return (
    <article ref={setNodeRef} style={style} className={`task-card${isDragging ? ' is-dragging' : ''}`}>
      <div className="task-card-top">
        <button className="drag-handle icon-button" aria-label={`Drag ${task.id}`} {...listeners} {...attributes}><GripVertical size={14} /></button>
        <button className="task-id" onClick={() => onOpen(task)}>{task.id}</button>
        <button className="card-menu icon-button" title="Delete task" onClick={() => onDelete(task.id)}><MoreHorizontal size={16} /></button>
      </div>
      <button className="task-card-title" onClick={() => onOpen(task)}>{task.title}</button>
      {task.description && <p className="task-card-description">{task.description}</p>}
      <div className="task-labels">{task.labels.slice(0, 2).map((label) => <span className={`task-label label-${label.toLowerCase().replace(/\s/g, '-')}`} key={label}>{label}</span>)}</div>
      <div className="task-card-footer">
        <span className={`priority priority-${task.priority.toLowerCase()}`}><i />{task.priority}</span>
        <span className="task-card-meta">{task.comments > 0 && <span><MessageSquare size={12} />{task.comments}</span>}{task.due && <span><CalendarDays size={12} />{task.due}</span>}</span>
        <Avatar person={task.assignee} small />
      </div>
    </article>
  )
}

function KanbanColumn({ column, tasks, onOpen, onDelete, onAdd }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  return (
    <section className={`kanban-column${isOver ? ' is-over' : ''}`} ref={setNodeRef}>
      <header className="column-header">
        <span className={`column-dot dot-${column.color}`} />
        <h2>{column.label}</h2><span className="column-count">{tasks.length}</span>
        <button className="icon-button column-add" title={`Add task to ${column.label}`} onClick={() => onAdd(column.id)}><Plus size={15} /></button>
      </header>
      <div className="task-list">
        {tasks.map((task) => <TaskCard task={task} key={task.id} onOpen={onOpen} onDelete={onDelete} />)}
        {tasks.length === 0 && <div className="empty-column">Drop a task here</div>}
        <button className="add-task-inline" onClick={() => onAdd(column.id)}><Plus size={14} /> Add task</button>
      </div>
    </section>
  )
}

function Modal({ title, children, onClose }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal" role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={17} /></button></header>{children}</section></div>
}

function WorkspaceSection({ section, boards, boardTasks, tasks, onSelectBoard, onOpenTask }) {
  if (section === 'Projects') {
    return <section className="section-page"><div className="section-page-heading"><div className="eyebrow"><span className="eyebrow-mark" /> NORTHSTAR LABS</div><h1>Projects</h1><p>Choose a board to continue where your team left off.</p></div><div className="project-list">{boards.map((board, index) => <button className="project-row" key={board} onClick={() => onSelectBoard(board)}><span className={`project-icon mini-${index % 3}`}><LayoutGrid size={17} /></span><span className="project-row-copy"><b>{board}</b><small>{index === 0 ? 'Product / Engineering' : index === 1 ? 'Product strategy' : 'Design systems'}</small></span><span className="project-task-count">{(boardTasks[board] || []).length} tasks</span><ChevronRight size={16} /></button>)}</div></section>
  }

  if (section === 'Activity') {
    return <section className="section-page"><div className="section-page-heading"><div className="eyebrow"><span className="eyebrow-mark" /> NORTHSTAR LABS</div><h1>Activity</h1><p>A recent view of work across your workspace.</p></div><div className="workspace-activity"><div className="workspace-day-label">TODAY</div><div className="workspace-activity-item"><Avatar person="Jordan Lee" /><div><p><b>Jordan Lee</b> moved <button onClick={() => onOpenTask('SYN-106')}>SYN-106 Create workspace navigation</button> to In review</p><small>12 minutes ago · Engineering Board</small></div></div><div className="workspace-activity-item"><Avatar person="Morgan Patel" /><div><p><b>Morgan Patel</b> commented on <button onClick={() => onOpenTask('SYN-101')}>SYN-101 Design database schema</button></p><small>1 hour ago · Engineering Board</small></div></div><div className="workspace-activity-item"><Avatar person="Sam Rivera" /><div><p><b>Sam Rivera</b> updated the Product Roadmap</p><small>Yesterday · Product Roadmap</small></div></div></div></section>
  }

  const completed = tasks.filter((task) => task.status === 'done').length
  const active = tasks.filter((task) => task.status === 'in-progress').length
  return (
    <section className="section-page">
      <div className="section-page-heading">
        <div className="eyebrow">
          <span className="eyebrow-mark" /> 
          NORTHSTAR LABS / {section.toUpperCase()}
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
          <b>{members.length}</b>
          <small>Northstar Labs</small>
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
            <button c
              lassName="overview-task-row" 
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
  const [workspace] = useState(readWorkspace)
  const [boards, setBoards] = useState(workspace.boards)
  const [boardTasks, setBoardTasks] = useState(workspace.boardTasks)
  const [boardDescriptions, setBoardDescriptions] = useState(workspace.boardDescriptions)
  const [selectedBoard, setSelectedBoard] = useState(workspace.selectedBoard)
  const tasks = boardTasks[selectedBoard] || emptyTasks
  const [username, setUsername] = useState(() => new URLSearchParams(window.location.search).get('username') || 'Avery Chen')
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
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [boardName, setBoardName] = useState(workspace.selectedBoard)
  const [boardDescription, setBoardDescription] = useState(workspace.boardDescriptions[workspace.selectedBoard] || '')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify({ boards, boardTasks, boardDescriptions, selectedBoard }))
  }, [boards, boardTasks, boardDescriptions, selectedBoard])
  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const selectedTask = tasks.find((task) => task.id === selectedTaskId) || null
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
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...changes } : task))
  }

  function deleteTask(id) {
    setTasks((current) => current.filter((task) => task.id !== id))
    setSelectedTaskId((current) => current === id ? null : current)
    setToast(`${id} deleted`)
  }

  function createTask(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    if (!title) return
    const nextNumber = Math.max(108, ...tasks.map((task) => Number(task.id.split('-')[1]) || 0)) + 1
    const newTask = {
      id: `SYN-${nextNumber}`, title, description: String(form.get('description') || ''),
      status: String(form.get('status') || 'backlog'), priority: String(form.get('priority') || 'Medium'),
      assignee: String(form.get('assignee') || 'Avery Chen'),
      labels: String(form.get('labels') || '').split(',').map((label) => label.trim()).filter(Boolean), comments: 0,
    }
    setTasks((current) => [newTask, ...current])
    setModal(null)
    setToast(`${newTask.id} created`)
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

  function addComment(event) {
    event.preventDefault()
    if (!selectedTask || !comment.trim()) return
    setComments((current) => ({ ...current, [selectedTask.id]: [...(current[selectedTask.id] || []), { author: username, text: comment.trim(), time: 'Just now' }] }))
    updateTask(selectedTask.id, { comments: (selectedTask.comments || 0) + 1 })
    setComment('')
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

  function closeSearch() {
    setShowSearch(false)
    setQuery('')
  }

  const nav = [
    { label: 'Overview', icon: LayoutGrid }, { label: 'My tasks', icon: ListTodo },
    { label: 'Projects', icon: FileText }, { label: 'Activity', icon: Activity },
  ]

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
          onClick={() => setToast('Workspace switcher is ready for workspace data')}
        >
          <span className="workspace-avatar">N</span>
          <span className="workspace-name"><b>Northstar Labs</b>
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
            <span>Northstar Labs</span>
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
                  <h1>{boardName}</h1>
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
                  Local board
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
              <span className="live-dot" /> All changes saved locally</span>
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
                      <select 
                        value={selectedTask.assignee} 
                        onChange={(event) => 
                          updateTask(selectedTask.id, 
                          { assignee: event.target.value }
                        )}
                      >
                        {members.map((member) => 
                          <option key={member.name}>{member.name}</option>
                        )}
                      </select>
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
                      <button 
                        className="icon-button" 
                        title="Add label" 
                        onClick={() => 
                          updateTask(selectedTask.id, 
                          { labels: [...selectedTask.labels, 'New label'] }
                        )}
                      >
                        <Plus size={14} />
                      </button>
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
                      <div className="timeline-entry">
                        <Avatar 
                          person={selectedTask.assignee} 
                          small 
                        />
                      <div>
                        <p><b>{selectedTask.assignee}</b> created this task</p><time>Dec 04 · 10:42 AM</time>
                      </div>
                    </div>
                    <div className="timeline-entry">
                      <span className="timeline-icon">
                        <Activity size={13} />
                      </span>
                    <div>
                      <p>Status changed to <b>{statusNames[selectedTask.status]}</b></p><time>Dec 04 · 11:08 AM</time>
                    </div>
                  </div>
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
                
                <div className="form-two-col">
                  <label>
                    Assignee
                    <select 
                      name="assignee" 
                      defaultValue="Avery Chen">
                        {members.map((member) => 
                        <option key={member.name}>
                          {member.name}</option>
                        )}
                    </select>
                  </label>
                  <label>
                    Labels
                    <input 
                      name="labels" 
                      placeholder="Frontend, API" />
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
          title="Invite to Northstar Labs" 
          onClose={() => setModal(null)}>
            <form 
              className="modal-form" 
              onSubmit={(event) => { 
                event.preventDefault(); 
                const email = new FormData(event.currentTarget).get('email'); 
                setModal(null); 
                setToast(`Invite sent to ${email}`) 
              }}>
                <p className="modal-copy">Bring your team into the work. Invites are sent by email.</p>
                <label>Email address
                  <input 
                    name="email" 
                    type="email" 
                    placeholder="teammate@company.com" 
                    required 
                  />
                </label>
                
                <div className="modal-form-actions">
                  <button 
                    type="button" 
                    className="button button-subtle" 
                    onClick={() => setModal(null)}>
                      Cancel
                  </button>
                  <button className="button button-primary">
                    <UserPlus size={14} /> Send invite
                  </button>
                </div>
            </form>
            
            <div className="member-list-heading">
              Workspace members 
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
                event.preventDefault(); 
                const form = new FormData(event.currentTarget); 
                const name = String(form.get('boardName')).trim() || selectedBoard; 
                const description = String(form.get('description')); 
                if (name !== selectedBoard && boards.includes(name)) { 
                  setToast('A board with that name already exists'); 
                  return 
                } 
                setBoards((current) => current.map((board) => board === selectedBoard ? name : board)); 
                setBoardTasks((current) => { const next = { ...current, [name]: current[selectedBoard] || [] }; 
                  if (name !== selectedBoard) 
                    delete next[selectedBoard]; 
                    return next
                }); 
                setBoardDescriptions((current) => { const next = { ...current, [name]: description }; 
                  if (name !== selectedBoard) 
                    delete next[selectedBoard]; 
                    return next
                }); 
                setSelectedBoard(name); 
                setBoardName(name); 
                setBoardDescription(description); 
                setModal(null); 
                setToast('Board settings updated') }}>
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
            <form 
              className="modal-form" 
              onSubmit={(event) => { event.preventDefault(); 
              const form = new FormData(event.currentTarget); 
              const name = String(form.get('name')).trim(); 
              const description = String(form.get('description')); 
              if (boards.includes(name)) { 
                setToast('A board with that name already exists'); 
                return
              } 
              setBoards((current) => [...current, name]); 
              setBoardTasks((current) => ({ ...current, [name]: [] })); 
              setBoardDescriptions((current) => ({ ...current, [name]: description })); 
              setSelectedBoard(name); 
              setBoardName(name); 
              setBoardDescription(description); 
              setActiveSection('Board'); 
              setModal(null); 
              setToast('Board created') 
            }}>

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
                event.preventDefault(); 
                const name = new FormData(event.currentTarget).get('name'); 
                setUsername(String(name)); 
                window.history.replaceState({}, '', `?username=${encodeURIComponent(String(name))}`); 
                setModal(null); 
                setToast('Profile updated') 
            }}>
              
            <label>Display name
              <input 
                name="name" 
                defaultValue={username} 
                required 
              />
            </label>
            
            <div className="modal-form-actions">
              <button className="button button-primary">
                Save profile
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
