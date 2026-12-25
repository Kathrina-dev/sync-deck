import { useEffect, useState } from 'react'
import { Bell, ChevronRight, LayoutGrid, ListTodo } from 'lucide-react'
import { apiRequest } from './api.js'
import { Avatar } from './BoardComponents.jsx'

const dateTime = (value) => value ? new Date(value).toLocaleString() : ''
const workflowStatus = (task) => task.status.trim().toLowerCase()

const activityVerbs = {
  'task.created': 'created',
  'task.updated': 'updated',
  'task.moved': 'moved',
  'comment.created': 'commented on',
}

function TaskList({ tasks, onOpenTask }) {
  return (
    <div className="overview-task-items">
      {tasks.map((task) => (
        <button
          className="overview-task-row"
          key={task.id}
          onClick={() => onOpenTask(task.board_id, task.identifier)}
        >
          <span className="task-id">{task.identifier}</span>
          <span className="workspace-task-name"><b>{task.title}</b><span>{task.board_name}</span></span>
          <small>{task.status}</small>
          <Avatar person={task.assignee_username} small />
        </button>
      ))}
    </div>
  )
}

function Overview({ boards, summary, onSelectBoard, onOpenTask }) {
  const { tasks, teamMembers } = summary
  const completed = tasks.filter((task) => workflowStatus(task) === 'done').length
  const inProgress = tasks.filter((task) => workflowStatus(task) === 'in progress').length

  return (
    <>
      <div className="overview-metrics">
        <div><span>Open tasks</span><b>{tasks.length - completed}</b></div>
        <div><span>In progress</span><b>{inProgress}</b></div>
        <div><span>Completed</span><b>{completed}</b></div>
        <div><span>Team members</span><b>{teamMembers}</b></div>
      </div>
      <div className="overview-lower">
        <div className="overview-task-list">
          <div className="section-subheading"><h2>Recently updated</h2><span>{tasks.length} total</span></div>
          {tasks.length ? <TaskList tasks={tasks.slice(0, 5)} onOpenTask={onOpenTask} /> : <p className="modal-copy">No tasks yet.</p>}
        </div>
        <div className="overview-board-list">
          <div className="section-subheading"><h2>Your boards</h2><span>{boards.length}</span></div>
          {boards.map((board, index) => (
            <button className="overview-board-row" key={board.id} onClick={() => onSelectBoard(board.id)}>
              <span className={`project-icon mini-${index % 3}`}><LayoutGrid size={15} /></span>
              <span>{board.name}</span>
              <ChevronRight size={14} />
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

function MyTasks({ tasks, userId, onOpenTask }) {
  const assigned = tasks.filter((task) => task.assignee_id === userId)
  if (assigned.length > 0) return <TaskList tasks={assigned} onOpenTask={onOpenTask} />

  return (
    <div className="workspace-empty-card">
      <ListTodo size={24} />
      <h2>No tasks assigned to you</h2>
      <p>Tasks assigned to you will appear here.</p>
    </div>
  )
}

function ActivityList({ activity, onOpenTask }) {
  if (!activity.length) return <p className="workspace-feed-status">No activity on your boards yet.</p>

  return (
    <div className="board-activity">
      {activity.map((entry) => (
        <div className="workspace-activity-item" key={entry.id}>
          <Avatar person={entry.username} />
          <div>
            <p>
              <b>{entry.username || 'Unknown user'}</b> {activityVerbs[entry.action] || entry.action.replaceAll('.', ' ')}{' '}
              <button onClick={() => onOpenTask(entry.board_id, entry.identifier)}>{entry.identifier} {entry.title}</button>
            </p>
            <small>{dateTime(entry.created_at)} · {entry.board_name}</small>
          </div>
        </div>
      ))}
    </div>
  )
}

export function NotificationItems({ notifications, onOpenTask, onOpenInvite, compact = false }) {
  return notifications.map((item) => (
    <div className="notification-item" key={item.id}>
      <Avatar person={item.actor_name} small={compact} />
      <div className="notification-copy">
        <p>
          <b>{item.actor_name || 'Unknown user'}</b>{' '}
          {item.kind === 'board.joined' && <>joined <b>{item.board_name}</b></>}
          {item.kind === 'board.invited' && <>invited you to <b>{item.board_name}</b></>}
          {item.kind === 'comment.created' && <>
            commented on{' '}
            {item.task_id ? (
              <button className="notification-link" onClick={() => onOpenTask(item.board_id, item.task_identifier)}>
                {item.task_identifier} {item.task_title}
              </button>
            ) : <b>{item.task_identifier} {item.task_title}</b>}
          </>}
        </p>
        <small>{dateTime(item.created_at)}{item.kind === 'comment.created' && ` · ${item.board_name}`}</small>
      </div>
      {item.pending_invite_id && (
        <button className="button button-subtle" onClick={onOpenInvite}>View invite</button>
      )}
    </div>
  ))
}

const sections = {
  Overview: { path: '/boards/summary', description: 'Tasks and team members across all your boards.' },
  'My tasks': { path: '/boards/summary', description: 'Tasks assigned to you across your boards.' },
  Activity: { path: '/activity', description: 'Recent changes across your boards.' },
  Notifications: { path: '/notifications', description: 'Board invites, new members, and comments.' },
}

export function WorkspaceSection({ section, boards, userId, onSelectBoard, onOpenTask, onOpenInvite }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const { path, description } = sections[section]

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await apiRequest(path)
        if (!active) return
        setData(result)
        setError('')
      } catch (error) {
        if (active) setError(error.message)
      }
    }
    load()
    const interval = window.setInterval(load, 30000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [path])

  return (
    <section className="section-page">
      <div className="section-page-heading"><h1>{section}</h1><p>{description}</p></div>
      {error && <p className="workspace-feed-status" role="alert">{error}</p>}
      {!data && !error && <p className="workspace-feed-status" role="status">Loading {section.toLowerCase()}…</p>}
      {data && section === 'Overview' && <Overview boards={boards} summary={data} onSelectBoard={onSelectBoard} onOpenTask={onOpenTask} />}
      {data && section === 'My tasks' && <MyTasks tasks={data.tasks} userId={userId} onOpenTask={onOpenTask} />}
      {data && section === 'Activity' && <ActivityList activity={data.activity} onOpenTask={onOpenTask} />}
      {data && section === 'Notifications' && (
        data.notifications.length > 0 ? (
          <div className="notification-history">
            <NotificationItems notifications={data.notifications} onOpenTask={onOpenTask} onOpenInvite={onOpenInvite} />
          </div>
        ) : (
          <div className="workspace-empty-card">
            <Bell size={24} />
            <h2>No notifications yet</h2>
            <p>Board invites, new members, and comments will appear here.</p>
          </div>
        )
      )}
    </section>
  )
}
