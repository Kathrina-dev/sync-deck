
import './App.css'
import { useEffect, useMemo, useState } from 'react'
import { PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import {
  Activity, Bell, Check, ChevronRight, FileText, LayoutGrid, ListTodo, Menu,
  MoreHorizontal, Plus, Search, Tag, UserMinus, UserPlus, Users, X, Trash2, Zap,
} from 'lucide-react'
import TaskEditor from './TaskEditor.jsx'
import { NotificationItems, WorkspaceSection } from './WorkspaceSections.jsx'
import { Avatar, AvatarStack, DeleteTaskDialog, DndContext, KanbanColumn, Modal, TaskLabels } from './BoardComponents.jsx'
import { apiRequest, getToken, setToken } from './api.js'
import { connectBoardSocket } from './boardSocket.js'

const columns = [
  { id: 'backlog', label: 'Backlog', color: 'gray' },
  { id: 'in-progress', label: 'In progress', color: 'violet' },
  { id: 'in-review', label: 'In review', color: 'cyan' },
  { id: 'done', label: 'Done', color: 'green' },
]

const statusNames = Object.fromEntries(columns.map((column) => [column.id, column.label]))
const emptyTasks = []
const dueDateTimestamp = (date) => date ? `${date}T00:00:00.000Z` : null

function toUiTask(task, board, existing) {
  const merged = { ...existing, ...task }
  const column = board.columns.find((item) => item.id === (merged.column_id || existing?.columnId))
  const status = column?.name.toLowerCase().replace(/\s+/g, '-') || 'backlog'
  const dueDate = Object.hasOwn(task, 'due_date')
    ? task.due_date ? new Date(task.due_date).toISOString().slice(0, 10) : ''
    : existing?.dueDate || ''
  return {
    id: merged.identifier || existing?.id,
    serverId: merged.id || existing?.serverId,
    columnId: merged.column_id || existing?.columnId,
    documentId: merged.document_id || existing?.documentId,
    title: merged.title || '',
    description: merged.description || '',
    status,
    priority: (merged.priority || existing?.priority || 'medium')[0].toUpperCase() + (merged.priority || existing?.priority || 'medium').slice(1).toLowerCase(),
    labels: merged.labels || existing?.labels || [],
    assigneeId: Object.hasOwn(task, 'assignee_id') ? task.assignee_id : existing?.assigneeId,
    assignee: Object.hasOwn(task, 'assignee_username') ? task.assignee_username || 'Unassigned' : existing?.assignee || 'Unassigned',
    dueDate,
    due: dueDate ? new Date(dueDateTimestamp(dueDate)).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '',
    comments: merged.comment_count ?? existing?.comments ?? 0,
    position: merged.position ?? existing?.position ?? 0,
    createdAt: merged.created_at || existing?.createdAt,
    updatedAt: merged.updated_at || existing?.updatedAt,
  }
}

function AssigneeOptions({ members, task }) {
  const formerAssignee = task?.assigneeId && !members.some((member) => member.userId === task.assigneeId)

  return (
    <>
      <option value="">Unassigned</option>
      {formerAssignee && <option value={task.assigneeId} disabled>{task.assignee}</option>}
      {members.map((member) => <option value={member.userId} key={member.userId}>{member.name}</option>)}
    </>
  )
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
        <div className="brand-row"><div className="brand-mark"><Zap size={17} fill="currentColor" /></div><span>Vertex</span></div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>Sign in to load your workspace from Vertex.</p>
        {(authError || error) && <div className="auth-error" role="alert">{authError || error}</div>}
        {mode === 'register' && <label>Username<input name="username" minLength="3" maxLength="50" autoComplete="username" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" minLength={mode === 'register' ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
        <button className="button button-primary" disabled={submitting}>{submitting ? 'Connecting...' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button className="auth-mode-toggle" type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setAuthError('') }}>
          {mode === 'login' ? 'New to Vertex? Create an account' : 'Already registered? Sign in'}
        </button>
      </form>
    </main>
  )
}

function App() {
  const [token, setAuthToken] = useState(getToken)
  const [boardInvitations, setBoardInvitations] = useState([])
  const [dismissedInvitationIds, setDismissedInvitationIds] = useState([])
  const [acceptingInvitationId, setAcceptingInvitationId] = useState('')
  const [boardRows, setBoardRows] = useState([])
  const boards = boardRows
  const [boardTasks, setBoardTasks] = useState({})
  const [boardDescriptions, setBoardDescriptions] = useState({})
  const [selectedBoardId, setSelectedBoardId] = useState('')
  const tasks = boardTasks[selectedBoardId] || emptyTasks
  const [username, setUsername] = useState('')
  const [userId, setUserId] = useState('')
  const [members, setMembers] = useState([])
  const [removingMemberId, setRemovingMemberId] = useState('')
  const [assigningTask, setAssigningTask] = useState(false)
  const [presenceUsers, setPresenceUsers] = useState([])
  const [loading, setLoading] = useState(Boolean(getToken()))
  const [apiError, setApiError] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const [modal, setModal] = useState(null)
  const [isCreatingBoard, setIsCreatingBoard] = useState(false)
  const [boardSubmitting, setBoardSubmitting] = useState(false)
  const [savingBoard, setSavingBoard] = useState(false)
  const [query, setQuery] = useState('')
  const [filterPriority, setFilterPriority] = useState('All priorities')
  const [filterAssignee, setFilterAssignee] = useState('Everyone')
  const [activeSection, setActiveSection] = useState('Board')
  const [showFilters] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showMobileNav, setShowMobileNav] = useState(false)
  const [toast, setToast] = useState('')
  const [comment, setComment] = useState('')
  const [comments, setComments] = useState({})
  const [taskActivity, setTaskActivity] = useState({})
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [recentNotifications, setRecentNotifications] = useState(null)
  const [notificationError, setNotificationError] = useState('')
  const [boardName, setBoardName] = useState('')
  const [boardDescription, setBoardDescription] = useState('')
  const selectedBoardRow = boardRows.find((board) => board.id === selectedBoardId)
  const selectedBoardName = selectedBoardRow?.name || ''
  const canEditBoard = ['owner', 'admin'].includes(selectedBoardRow?.role)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => {
    if (!token) return undefined
    let active = true
    async function loadBoards() {
      try {
        const { user } = await apiRequest('/auth/me')
        const boardResponse = await apiRequest('/boards')
        const loadedBoards = boardResponse.boards
        if (!active) return
        setUsername(user.username)
        setUserId(user.id)
        setBoardRows(loadedBoards)
        const storedBoardId = sessionStorage.getItem('vertex-board-id')
        const nextBoardId = loadedBoards.some((board) => board.id === storedBoardId)
          ? storedBoardId
          : loadedBoards[0]?.id || ''
        setSelectedBoardId(nextBoardId)
        if (nextBoardId) sessionStorage.setItem('vertex-board-id', nextBoardId)
        else sessionStorage.removeItem('vertex-board-id')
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
    loadBoards()
    return () => { active = false }
  }, [token])

  useEffect(() => {
    if (!token) return undefined
    let active = true
    async function checkBoardInvitations() {
      try {
        const { invitations } = await apiRequest('/boards/invites')
        if (!active) return
        setBoardInvitations(invitations)
        const hasNewInvitation = invitations.some((invitation) => !dismissedInvitationIds.includes(invitation.id))
        if (hasNewInvitation && !modal) setModal({ type: 'board-invites' })
      } catch (error) {
        if (active) setToast(error.message)
      }
    }
    checkBoardInvitations()
    const intervalId = window.setInterval(checkBoardInvitations, 30000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [token, modal, dismissedInvitationIds])

  useEffect(() => {
    if (!token) return undefined
    let active = true
    async function loadNotifications() {
      try {
        const { notifications } = await apiRequest('/notifications?recent=true')
        if (!active) return
        setRecentNotifications(notifications)
        setNotificationError('')
      } catch (error) {
        if (active) setNotificationError(error.message)
      }
    }
    loadNotifications()
    const interval = window.setInterval(loadNotifications, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [token, notificationsOpen, boardRows])

  useEffect(() => {
    if (!token || !selectedBoardId) return undefined
    let active = true
    async function loadSelectedBoard() {
      setLoading(true)
      try {
        const board = boardRows.find((item) => item.id === selectedBoardId)
        const [taskResponse, memberResponse] = await Promise.all([
          apiRequest(`/tasks/board/${selectedBoardId}`),
          apiRequest(`/boards/${selectedBoardId}/members`),
        ])
        if (!active) return
        setMembers(memberResponse.members.map((member) => ({
          userId: member.user_id,
          name: member.username,
          email: member.email,
          role: member.role,
          initials: member.username.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
          color: 'cyan',
        })))
        setBoardTasks((current) => ({
          ...current,
          [selectedBoardId]: taskResponse.tasks.map((task) => toUiTask(task, board)),
        }))
        setBoardName(board?.name || '')
        setBoardDescription(board?.description || '')
      } catch (error) {
        if (!active) return
        setApiError(error.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadSelectedBoard()
    return () => { active = false }
  }, [token, selectedBoardId, boardRows])

  useEffect(() => {
    if (!token || !selectedBoardId || !selectedBoardRow) return undefined
    const socket = connectBoardSocket(token)
    const boardId = selectedBoardId
    const board = selectedBoardRow
    const applyPresence = (payload) => {
      if (payload.boardId !== boardId) return
      setPresenceUsers(payload.users || [])
    }
    const applyTask = (payload) => {
      const task = payload?.task
      if (!task || task.board_id !== boardId) return
      setBoardTasks((current) => {
        const currentTasks = current[board.id] || []
        const existing = currentTasks.find((item) => item.serverId === task.id || item.id === task.identifier)
        const nextTask = toUiTask(task, board, existing)
        const nextTasks = existing
          ? currentTasks.map((item) => item.serverId === task.id || item.id === task.identifier ? nextTask : item)
          : [nextTask, ...currentTasks]
        return { ...current, [board.id]: nextTasks.sort((left, right) => left.position - right.position) }
      })
    }
    const applyDelete = ({ id, boardId: eventBoardId }) => {
      if (eventBoardId !== boardId) return
      setBoardTasks((current) => ({
        ...current,
        [board.id]: (current[board.id] || []).filter((task) => task.serverId !== id),
      }))
    }
    const joinBoard = () => {
      setPresenceUsers([])
      socket.emit('board:join', { boardId }, (ack) => {
        if (ack?.ok) setPresenceUsers(ack.users || [])
        else setToast(ack?.error || 'Could not join board presence')
      })
    }
    const onConnectError = (error) => setToast(`Realtime connection failed: ${error.message}`)
    socket.on('connect', joinBoard)
    socket.on('connect_error', onConnectError)
    if (socket.connected) joinBoard()
    socket.on('presence:joined', applyPresence)
    socket.on('presence:left', applyPresence)
    socket.on('task:created', applyTask)
    socket.on('task:updated', applyTask)
    socket.on('task:moved', applyTask)
    socket.on('task:deleted', applyDelete)
    return () => {
      socket.off('connect', joinBoard)
      socket.off('connect_error', onConnectError)
      socket.off('presence:joined', applyPresence)
      socket.off('presence:left', applyPresence)
      socket.off('task:created', applyTask)
      socket.off('task:updated', applyTask)
      socket.off('task:moved', applyTask)
      socket.off('task:deleted', applyDelete)
      socket.emit('board:leave', { boardId })
      socket.disconnect()
    }
  }, [token, selectedBoardId, selectedBoardRow])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const selectedTask = tasks.find((task) => task.id === selectedTaskId) || null
  const selectedTaskServerId = selectedTask?.serverId
  const selectedTaskUpdatedAt = selectedTask?.updatedAt

  useEffect(() => {
    if (!selectedTaskServerId) return undefined
    let active = true
    apiRequest(`/tasks/${selectedTaskServerId}/comments`).then(({ comments: loadedComments }) => {
      if (!active) return
      setComments((current) => ({
        ...current,
        [selectedTaskServerId]: loadedComments.map((item) => ({
          id: item.id,
          author: item.username || username,
          text: item.content,
          time: new Date(item.created_at).toLocaleString(),
        })),
      }))
    }).catch((error) => { if (active) setToast(error.message) })
    return () => { active = false }
  }, [selectedTaskServerId, username])

  useEffect(() => {
    if (!selectedTaskServerId) return undefined
    let active = true
    apiRequest(`/tasks/${selectedTaskServerId}/activity`).then(({ activity }) => {
      if (!active) return
      const latest = activity.filter((item) => item.action !== 'comment.created').slice(0, 2)
      setTaskActivity((current) => ({ ...current, [selectedTaskServerId]: latest }))
    }).catch((error) => { if (active) setToast(error.message) })
    return () => { active = false }
  }, [selectedTaskServerId, selectedTaskUpdatedAt])

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const matchesText = `${task.id} ${task.title} ${task.description}`.toLowerCase().includes(query.toLowerCase())
    const matchesPriority = filterPriority === 'All priorities' || task.priority === filterPriority
    const matchesAssignee = filterAssignee === 'Everyone' || task.assignee === filterAssignee
    return matchesText && matchesPriority && matchesAssignee
  }), [tasks, query, filterPriority, filterAssignee])

  function setTasks(update) {
    setBoardTasks((current) => ({
      ...current,
      [selectedBoardId]: typeof update === 'function' ? update(current[selectedBoardId] || []) : update,
    }))
  }

  async function updateTask(id, changes) {
    const task = tasks.find((item) => item.id === id)
    if (!task?.serverId) return
    const board = selectedBoardRow
    if (changes.status && changes.status !== task.status) {
      const column = board?.columns.find((item) => item.name.toLowerCase().replace(/\s+/g, '-') === changes.status)
      if (!column) return setToast('That workflow column is not available on this board')
      const position = Math.max(0, ...tasks.filter((item) => item.status === changes.status).map((item) => item.position || 0)) + 1000
      try {
        const { task: moved } = await apiRequest(`/tasks/${task.serverId}/move`, { method: 'PATCH', body: { columnId: column.id, position } })
        setTasks((current) => current.map((item) => item.id === id ? toUiTask(moved, board, item) : item))
      } catch (error) {
        setToast(error.message)
      }
      return
    }
    const payload = {}
    if ('title' in changes) payload.title = changes.title
    if ('description' in changes) payload.description = changes.description
    if ('priority' in changes) payload.priority = changes.priority.toLowerCase()
    if ('assigneeId' in changes) payload.assigneeId = changes.assigneeId
    if ('dueDate' in changes) payload.dueDate = dueDateTimestamp(changes.dueDate)
    if (Object.keys(payload).length) {
      const updatingAssignee = 'assigneeId' in payload
      if (updatingAssignee) setAssigningTask(true)
      try {
        const { task: updated } = await apiRequest(`/tasks/${task.serverId}`, { method: 'PATCH', body: payload })
        setTasks((current) => current.map((item) => item.serverId === task.serverId ? toUiTask(updated, board, item) : item))
      } catch (error) {
        setToast(error.message)
      } finally {
        if (updatingAssignee) setAssigningTask(false)
      }
    }
  }

  async function changeLabel(name, add) {
    if (!selectedTask) return false
    const path = `/tasks/${selectedTask.serverId}/labels`
    try {
      const { task } = await (add
        ? apiRequest(path, { method: 'POST', body: { name } })
        : apiRequest(`${path}?${new URLSearchParams({ name })}`, { method: 'DELETE' }))
      setTasks((current) => current.map((item) => item.serverId === task.id ? toUiTask(task, selectedBoardRow, item) : item))
      return true
    } catch (error) {
      setToast(error.message)
      return false
    }
  }

  function requestTaskDeletion(id) {
    const task = tasks.find((item) => item.id === id)
    if (task?.serverId) setModal({ type: 'delete-task', task })
  }

  async function deleteTask(task) {
    await apiRequest(`/tasks/${task.serverId}`, { method: 'DELETE' })
    setTasks((current) => current.filter((item) => item.serverId !== task.serverId))
    setSelectedTaskId((current) => current === task.id ? null : current)
    setModal(null)
    setToast(`${task.id} deleted`)
  }

  async function createTask(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    if (!title) return
    const board = selectedBoardRow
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
          assigneeId: form.get('assigneeId') || null,
          dueDate: dueDateTimestamp(form.get('dueDate')),
        },
      })
      const newTask = toUiTask(task, board)
      setTasks((current) => current.some((item) => item.serverId === newTask.serverId) ? current : [newTask, ...current])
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
      setComments((current) => {
        const taskComments = current[selectedTask.serverId] || []
        if (taskComments.some((item) => item.id === created.id)) return current
        return {
          ...current,
          [selectedTask.serverId]: [...taskComments, { id: created.id, author: username, text: created.content, time: 'Just now' }],
        }
      })
      setTasks((current) => current.map((task) => task.id === selectedTask.id ? { ...task, comments: (task.comments || 0) + 1 } : task))
      setComment('')
    } catch (error) {
      setToast(error.message)
    }
  }

  function selectNavigation(section) {
    setSelectedTaskId(null)
    setActiveSection(section)
    setNotificationsOpen(false)
    setShowMobileNav(false)
  }

  function loadBoardInView(boardId) {
    const board = boardRows.find((item) => item.id === boardId)
    if (!board) return
    sessionStorage.setItem('vertex-board-id', boardId)
    setSelectedBoardId(boardId)
    setBoardName(board.name)
    setBoardDescription(boardDescriptions[boardId] || '')
  }

  function selectBoard(boardId) {
    loadBoardInView(boardId)
    selectNavigation('Board')
  }

  function openBoardTask(boardId, identifier) {
    loadBoardInView(boardId)
    setNotificationsOpen(false)
    setComment('')
    setSelectedTaskId(identifier)
  }

  async function openBoardInvites() {
    try {
      const { invitations } = await apiRequest('/boards/invites')
      setBoardInvitations(invitations)
      setNotificationsOpen(false)
      if (invitations.length) setModal({ type: 'board-invites' })
      else setToast('No pending board invitations')
    } catch (error) {
      setToast(error.message)
    }
  }

  async function createBoard(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') || '').trim()
    const description = String(form.get('description') || '')
    if (!name || boards.some((board) => board.name === name)) return setToast('Choose a unique board name')
    setBoardSubmitting(true)
    try {
      const { board } = await apiRequest('/boards', {
        method: 'POST',
        body: { name, description },
      })
      setBoardRows((current) => [...current, board])
      setBoardTasks((current) => ({ ...current, [board.id]: [] }))
      setBoardDescriptions((current) => ({ ...current, [board.id]: board.description || '' }))
      setSelectedBoardId(board.id)
      sessionStorage.setItem('vertex-board-id', board.id)
      setBoardName(board.name)
      setBoardDescription(board.description || '')
      setActiveSection('Board')
      setIsCreatingBoard(false)
      setModal(null)
      setToast('Board created')
    } catch (error) {
      setToast(error.message)
    } finally {
      setBoardSubmitting(false)
    }
  }

  async function saveBoardSettings(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSavingBoard(true)
    try {
      const { board } = await apiRequest(`/boards/${selectedBoardId}`, {
        method: 'PATCH',
        body: {
          name: form.get('boardName'),
          description: String(form.get('description') || '').trim() || null,
        },
      })
      setBoardRows((current) => current.map((item) => item.id === board.id ? { ...item, ...board } : item))
      setBoardDescriptions((current) => ({ ...current, [board.id]: board.description || '' }))
      setModal(null)
      setToast('Board settings saved')
    } catch (error) {
      setToast(error.message)
    } finally {
      setSavingBoard(false)
    }
  }

  async function inviteMember(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    try {
      await apiRequest(`/boards/${selectedBoardId}/invites`, {
        method: 'POST',
        body: { email, role: 'member' },
      })
      setModal(null)
      setToast(`Invitation sent to ${email}`)
    } catch (error) {
      setToast(error.message)
    }
  }

  async function removeMember(member) {
    setRemovingMemberId(member.userId)
    try {
      await apiRequest(`/boards/${selectedBoardId}/members/${member.userId}`, { method: 'DELETE' })
      setMembers((current) => current.filter((item) => item.userId !== member.userId))
      setToast(`${member.name} removed from the board`)
    } catch (error) {
      setToast(error.message)
    } finally {
      setRemovingMemberId('')
    }
  }

  async function acceptBoardInvitation(invitation) {
    setAcceptingInvitationId(invitation.id)
    try {
      const { board } = await apiRequest(`/boards/invites/${invitation.id}/accept`, { method: 'POST' })
      setBoardRows((current) => [board, ...current.filter((item) => item.id !== board.id)])
      sessionStorage.setItem('vertex-board-id', board.id)
      setSelectedBoardId(board.id)
      setSelectedTaskId(null)
      setActiveSection('Board')
      setBoardInvitations((current) => current.filter((item) => item.id !== invitation.id))
      setModal(boardInvitations.length > 1 ? { type: 'board-invites' } : null)
      setLoading(true)
      setToast(`Joined ${board.name}`)
    } catch (error) {
      setToast(error.message)
    } finally {
      setAcceptingInvitationId('')
    }
  }

  function dismissBoardInvitations() {
    setDismissedInvitationIds((current) => [...new Set([...current, ...boardInvitations.map((invitation) => invitation.id)])])
    setModal(null)
  }

  function closeSearch() {
    setShowSearch(false)
    setQuery('')
  }

  const nav = [
    { label: 'Overview', icon: LayoutGrid }, { label: 'My tasks', icon: ListTodo },
    { label: 'Activity', icon: Activity }, { label: 'Notifications', icon: Bell },
  ]

  if (!token) return <AuthScreen error={apiError} onAuthenticated={(result) => { setUsername(result.user.username); setLoading(true); setApiError(''); setAuthToken(result.token) }} />
  if (loading) return <main className="auth-screen"><p className="auth-loading">Loading your workspace...</p></main>
  if (apiError) return (
    <main className="auth-screen">
      <section className="auth-panel">
        <div className="brand-row"><div className="brand-mark"><Zap size={17} fill="currentColor" /></div><span>Vertex</span></div>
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
          <span>Vertex</span>
        </div>

        <nav 
          className="primary-nav"
          aria-label="Primary navigation">
            {nav.map(({ label, icon: Icon }) => 
              <button key={label} 
              className={`nav-item${activeSection === label ? ' nav-active' : ''}`} 
              onClick={() => selectNavigation(label)}>
                <Icon size={16} />
                <span>{label}</span>
              </button>
            )}
        </nav>

        <div className="sidebar-section-heading">
          <span>Boards</span>
          <button 
            className="icon-button" 
            title="Create board"
            aria-label="Create board"
            onClick={() => boards.length ? setModal({ type: 'board' }) : setIsCreatingBoard(true)}>
              <Plus size={15} />
          </button>
        </div>
        <div className="board-nav">
          {boards.map((board, index) => 
            <button key={board.id}
              className={`nav-item board-nav-item${selectedBoardId === board.id ? ' nav-active' : ''}`}
              onClick={() => selectBoard(board.id)}>
                <span className={`board-mini-icon mini-${index % 3}`}>
                  <LayoutGrid size={13} />
                </span>
                <span>{board.name}</span>
            </button>
          )}
        </div>

        <div className="sidebar-spacer" />
        
        <button 
          className="profile-row" 
          onClick={() => setModal({ type: 'profile' })}>
            <Avatar person={username} />
            <span>
              <b>{username}</b>
            </span>
            <MoreHorizontal size={17} />
          </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setShowMobileNav(true)}>
            <Menu size={18} />
          </button>
          {selectedTask && (
            <nav className="task-detail-breadcrumb" aria-label="Task breadcrumb">
              <button onClick={() => setSelectedTaskId(null)}>{selectedBoardName}</button>
              <ChevronRight size={13} aria-hidden="true" />
              <span aria-current="page">{selectedTask.id}</span>
            </nav>
          )}
          <div className="topbar-actions">
            {selectedTask && (
              <button className="icon-button" title="Close task" aria-label="Close task" onClick={() => setSelectedTaskId(null)}>
                <X size={17} />
              </button>
            )}
            <button 
              className="icon-button"
              onClick={() => setNotificationsOpen((value) => !value)} 
              aria-label="Notifications"
              aria-expanded={notificationsOpen}>
                <Bell size={17} />
            </button>
            <Avatar person={username} />
          </div>

          {notificationsOpen && (
            <div className="notification-popover">
              <div className="popover-heading"><b>Notifications</b></div>
              {notificationError && <p className="workspace-feed-status" role="alert">{notificationError}</p>}
              {!notificationError && !recentNotifications && <p className="workspace-feed-status" role="status">Loading notifications…</p>}
              {!notificationError && recentNotifications?.length === 0 && <p className="workspace-feed-status">No notifications yet.</p>}
              {recentNotifications && (
                <NotificationItems
                  notifications={recentNotifications.slice(0, 3)}
                  onOpenTask={openBoardTask}
                  onOpenInvite={openBoardInvites}
                  compact
                />
              )}
              <button className="popover-footer" onClick={() => selectNavigation('Notifications')}>
                View all notifications <ChevronRight size={14} />
              </button>
            </div>
          )}
        </header>

        {selectedTask && (
          <section className="task-detail" aria-label={`Task ${selectedTask.id}`}>
            <div className="task-detail-content">
              <div className="task-title-edit">
                <input
                  aria-label="Task title"
                  value={selectedTask.title}
                  onChange={(event) => updateTask(selectedTask.id, { title: event.target.value })}
                />
              </div>

              <div className="task-detail-layout">
                <div className="task-detail-document">
                  <TaskEditor key={selectedTaskServerId} task={selectedTask} username={username} />

                  <section>
                    <div className="activity-heading"><h3>Comments</h3></div>
                    <div className="timeline">
                      {(comments[selectedTaskServerId] || []).map((item) => (
                        <div className="timeline-entry" key={item.id}>
                          <Avatar person={item.author} small />
                          <div>
                            <p><b>{item.author}</b></p>
                            <blockquote>{item.text}</blockquote>
                            <time>{item.time}</time>
                          </div>
                        </div>
                      ))}
                    </div>
                    <form className="comment-form" onSubmit={addComment}>
                      <Avatar person={username} small />
                      <input
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        placeholder="Leave a comment..."
                        aria-label="Comment"
                      />
                      <button className="button button-primary" disabled={!comment.trim()}>Send</button>
                    </form>
                  </section>

                  <section className="activity-section">
                    <div className="activity-heading"><h3>Recent activity</h3></div>
                    <div className="timeline">
                      {(taskActivity[selectedTaskServerId] || []).map((item) => (
                        <div className="timeline-entry" key={item.id}>
                          <Avatar person={item.username || 'Vertex'} small />
                          <div>
                            <p><b>{item.username || 'Vertex'}</b> {item.action.replace('task.', '').replaceAll('.', ' ')}</p>
                            <time>{new Date(item.created_at).toLocaleString()}</time>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <aside className="task-properties" aria-label="Task properties">
                  <label className="property-control">
                    <span>Status</span>
                    <select value={selectedTask.status} onChange={(event) => updateTask(selectedTask.id, { status: event.target.value })}>
                      {columns.map((column) => <option value={column.id} key={column.id}>{column.label}</option>)}
                    </select>
                  </label>
                  <label className="property-control">
                    <span>Priority</span>
                    <select value={selectedTask.priority} onChange={(event) => updateTask(selectedTask.id, { priority: event.target.value })}>
                      {['Urgent', 'High', 'Medium', 'Low'].map((priority) => <option key={priority}>{priority}</option>)}
                    </select>
                  </label>
                  <label className="property-control">
                    <span>Assignee</span>
                    <select
                      value={selectedTask.assigneeId || ''}
                      disabled={assigningTask}
                      onChange={(event) => updateTask(selectedTask.id, { assigneeId: event.target.value || null })}
                    >
                      <AssigneeOptions members={members} task={selectedTask} />
                    </select>
                  </label>
                  <label className="property-control">
                    <span>Due date</span>
                    <input
                      type="date"
                      value={selectedTask.dueDate}
                      onChange={(event) => updateTask(selectedTask.id, { dueDate: event.target.value })}
                    />
                  </label>
                  <TaskLabels key={selectedTask.serverId} labels={selectedTask.labels} onChange={changeLabel} />
                  <button type="button" className="button task-delete-button" onClick={() => requestTaskDeletion(selectedTask.id)}>
                    <Trash2 size={15} />
                    Delete task
                  </button>
                </aside>
              </div>
            </div>
          </section>
        )}

        {!selectedTask && activeSection !== 'Board' && (
          <WorkspaceSection
            key={activeSection}
            section={activeSection}
            boards={boards}
            userId={userId}
            onSelectBoard={selectBoard}
            onOpenTask={openBoardTask}
            onOpenInvite={openBoardInvites}
          />
        )}

        {!selectedTask && activeSection === 'Board' && <div className="board-page">
          {(!boardRows.length || isCreatingBoard) ? (
            <section className="board-create-canvas">
              <div className="board-create-content">
                <span className="workspace-create-icon"><LayoutGrid size={21} /></span>
                <div className="eyebrow"><span className="eyebrow-mark" /> PRIVATE BOARD</div>
                <h1>{boardRows.length ? 'Create a board' : 'Create your first board'}</h1>
                <p>Boards are private. Invite specific people when you are ready to share one.</p>
                <form className="board-create-form" onSubmit={createBoard}>
                  <label htmlFor="board-name">Board name</label>
                  <input id="board-name" name="name" placeholder="e.g. Product planning" minLength="2" maxLength="150" required autoFocus />
                  <button className="button button-primary" disabled={boardSubmitting}>
                    <Plus size={15} /> {boardSubmitting ? 'Creating...' : 'Create board'}
                  </button>
                </form>
                {boardRows.length > 0 && <button className="workspace-create-cancel" onClick={() => setIsCreatingBoard(false)}>Cancel</button>}
              </div>
            </section>
          ) : (
          <>
          <section className="board-heading">
            <div className="board-heading-left">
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
              <div className="board-live-presence" aria-label={`${presenceUsers.length} active board viewers`}>
                <AvatarStack people={presenceUsers.map((person) => ({ name: person.username }))} members={members} />
                <span>{presenceUsers.length} viewing</span>
              </div>
              <span className="action-divider" />

              <button 
                className="button button-primary" 
                onClick={() => setModal({ type: 'task', status: 'backlog' })}>
                  <Plus size={15} /> New task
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
                  members={members}
                  tasks={visibleTasks.filter((task) => task.status === column.id)} 
                  onOpen={(task) => setSelectedTaskId(task.id)} 
                  onAdd={(status) => setModal({ type: 'task', status })} 
                />)}
              </div>
          </DndContext>
          </>
          )}
        </div>}
      </main>

      {modal?.type === 'delete-task' && (
        <DeleteTaskDialog task={modal.task} onCancel={() => setModal(null)} onConfirm={deleteTask} />
      )}

      {modal?.type === 'task' && (
        <Modal title="Create task" onClose={() => setModal(null)}>
          <form className="modal-form" onSubmit={createTask}>
            <label>
              Task title
              <input name="title" placeholder="What needs to be done?" autoFocus required />
            </label>
            <div className="form-two-col">
              <label>
                Status
                <select name="status" defaultValue={modal.status || 'backlog'}>
                  {columns.map((column) => <option value={column.id} key={column.id}>{column.label}</option>)}
                </select>
              </label>
              <label>
                Priority
                <select name="priority" defaultValue="Medium">
                  {['Urgent', 'High', 'Medium', 'Low'].map((priority) => <option key={priority}>{priority}</option>)}
                </select>
              </label>
            </div>
            <div className="form-two-col">
              <label>
                Assignee
                <select name="assigneeId" defaultValue=""><AssigneeOptions members={members} /></select>
              </label>
              <label>
                Due date
                <input type="date" name="dueDate" />
              </label>
            </div>
            <div className="modal-form-actions">
              <button type="button" className="button button-subtle" onClick={() => setModal(null)}>Cancel</button>
              <button className="button button-primary"><Plus size={14} /> Create task</button>
            </div>
          </form>
        </Modal>
      )}

      {modal?.type === 'board-invites' && (
        <Modal
          title={boardInvitations.length === 1 ? 'Board invitation' : 'Board invitations'}
          className="board-invitation-modal"
          onClose={dismissBoardInvitations}
        >
          <div className="board-invitation-list">
            {boardInvitations.map((invitation) => (
              <article className="board-invitation-row" key={invitation.id}>
                <span className="workspace-invitation-icon"><LayoutGrid size={17} /></span>
                <div className="board-invitation-copy">
                  <b>{invitation.board_name}</b>
                  <small>Invited by {invitation.invited_by_username}</small>
                  <small>Role: {invitation.role}</small>
                </div>
                <button
                  className="button button-primary"
                  disabled={Boolean(acceptingInvitationId)}
                  onClick={() => acceptBoardInvitation(invitation)}
                >
                  {acceptingInvitationId === invitation.id ? 'Accepting...' : 'Accept'}
                </button>
              </article>
            ))}
          </div>
          <div className="modal-form-actions">
            <button className="button button-subtle" onClick={dismissBoardInvitations}>Not now</button>
          </div>
        </Modal>
      )}

      {modal?.type === 'invite' &&
        <Modal
          title={`Invite to ${boardName}`}
          onClose={() => setModal(null)}>
            <form className="modal-form" onSubmit={inviteMember}>
              <label>Email address
                <input name="email" type="email" placeholder="teammate@example.com" required autoFocus />
              </label>
              <div className="modal-form-actions">
                <button type="button" className="button button-subtle" onClick={() => setModal(null)}>Cancel</button>
                <button className="button button-primary"><UserPlus size={14} /> Invite member</button>
              </div>
            </form>
            <div className="member-list-heading">
              Board members
              <span>{members.length}</span>
            </div>
            <div className="member-list">
              {members.map((member) =>
              <div className="member-row" key={member.userId}>
                <Avatar person={member.name} />
                <span>
                  <b>{member.name}</b>
                  <small>{member.role}</small>
                </span>
                {presenceUsers.some((person) => person.userId === member.userId) && (
                  <span className="member-online"><i className="online-dot" />Active</span>
                )}
              </div>)}
            </div>
        </Modal>
      }
      {modal?.type === 'settings' && (
        <Modal title="Board settings" onClose={() => setModal(null)}>
            <form className="modal-form" onSubmit={saveBoardSettings}>
                  <label>Board name
                    <input name="boardName" defaultValue={boardName} required maxLength={150} readOnly={!canEditBoard} />
                  </label>
                  <label>Description
                    <input name="description" defaultValue={boardDescription} maxLength={1000} readOnly={!canEditBoard} />
                  </label>

                  <div className="settings-members">
                    <div className="settings-members-heading">
                      <span>Board members</span>
                      {canEditBoard && (
                        <button type="button" className="button button-subtle" onClick={() => setModal({ type: 'invite' })}>
                          <UserPlus size={14} /> Invite member
                        </button>
                      )}
                    </div>
                    <div className="settings-member-list">
                      {members.map((member) => (
                        <div className="settings-member-row" key={member.userId}>
                          <Avatar person={member.name} />
                          <span className="settings-member-identity">
                            <b>{member.name}</b>
                            <small>{member.email}</small>
                          </span>
                          <span className="settings-member-role">{member.role}</span>
                          {canEditBoard && member.role !== 'owner' && member.userId !== userId && (
                            <button
                              type="button"
                              className="icon-button settings-remove-member"
                              title={`Remove ${member.name} from board`}
                              aria-label={`Remove ${member.name} from board`}
                              disabled={Boolean(removingMemberId)}
                              onClick={() => removeMember(member)}
                            >
                              <UserMinus size={15} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="modal-form-actions">
                    <button 
                      type="button" className="button button-subtle" 
                      onClick={() => setModal(null)}>
                        Cancel
                    </button>
                    {canEditBoard && (
                      <button className="button button-primary" disabled={savingBoard}>
                        {savingBoard ? 'Saving…' : 'Save changes'}
                      </button>
                    )}
                  </div>
            </form>
        </Modal>
      )}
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
                setSelectedBoardId('')
                setUsername('')
                setUserId('')
                setRecentNotifications(null)
                setNotificationError('')
                setNotificationsOpen(false)
                setActiveSection('Board')
                setSelectedTaskId(null)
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
