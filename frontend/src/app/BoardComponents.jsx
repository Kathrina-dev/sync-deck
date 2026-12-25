import { useEffect, useRef, useState } from 'react'
import { DndContext, useDraggable, useDroppable } from '@dnd-kit/core'
import {
  CalendarDays,
  GripVertical,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react'

export function Avatar({ person, members, small = false }) {
  const initials = person?.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  const member = (members || []).find((item) => item.name === person) || { name: person || 'Unassigned', initials: initials || '--', color: 'gray' }
  return <span className={`avatar avatar-${member.color}${small ? ' avatar-small' : ''}`} title={member.name}>{member.initials}</span>
}

export function AvatarStack({ people, members, limit = 4 }) {
  return (
    <div className="avatar-stack">
      {people.slice(0, limit).map((person) => <Avatar key={person.name} person={person.name} members={members} />)}
      {people.length > limit && <span className="avatar avatar-overflow">+{people.length - limit}</span>}
    </div>
  )
}

export function TaskLabels({ labels, onChange }) {
  const [pending, setPending] = useState(false)

  async function changeLabel(name, add) {
    setPending(true)
    try {
      return await onChange(name, add)
    } finally {
      setPending(false)
    }
  }

  async function addLabel(event) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('label')).trim()
    if (name && await changeLabel(name, true)) form.reset()
  }

  return (
    <div className="property-control">
      <span>Labels</span>
      {labels.length > 0 && (
        <div className="task-labels">
          {labels.map((label) => (
            <span className="task-label editable-task-label" key={label}>
              {label}
              <button type="button" aria-label={`Remove label ${label}`} disabled={pending} onClick={() => changeLabel(label, false)}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <form className="task-label-form" onSubmit={addLabel}>
        <input name="label" aria-label="New label" placeholder="New label" maxLength={50} required disabled={pending} />
        <button className="button button-subtle" aria-label="Add label" disabled={pending}><Plus size={14} /></button>
      </form>
    </div>
  )
}

export function TaskCard({ task, members, onOpen }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id, data: { task } })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
  return (
    <article ref={setNodeRef} style={style} className={`task-card${isDragging ? ' is-dragging' : ''}`}>
      <div className="task-card-top">
        <button className="drag-handle icon-button" aria-label={`Drag ${task.id}`} {...listeners} {...attributes}><GripVertical size={14} /></button>
        <button className="task-id" onClick={() => onOpen(task)}>{task.id}</button>
      </div>
      <button className="task-card-title" onClick={() => onOpen(task)}>{task.title}</button>
      <div className="task-labels">{task.labels.slice(0, 2).map((label) => <span className={`task-label label-${label.toLowerCase().replace(/\s/g, '-')}`} key={label}>{label}</span>)}</div>
      <div className="task-card-footer">
        <span className={`priority priority-${task.priority.toLowerCase()}`}><i />{task.priority}</span>
        <span className="task-card-meta">{task.comments > 0 && <span><MessageSquare size={12} />{task.comments}</span>}{task.due && <span><CalendarDays size={12} />{task.due}</span>}</span>
        <Avatar person={task.assignee} members={members} small />
      </div>
    </article>
  )
}

export function KanbanColumn({ column, tasks, members, onOpen, onAdd }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  return (
    <section className={`kanban-column${isOver ? ' is-over' : ''}`} ref={setNodeRef}>
      <header className="column-header">
        <span className={`column-dot dot-${column.color}`} />
        <h2>{column.label}</h2>
        <span className="column-count">{tasks.length}</span>
        <button
          type="button"
          className="add-task-inline"
          onClick={() => onAdd(column.id)}
        >
          <Plus size={14} /> Add task
        </button>
      </header>
      <div className="task-list">
        {tasks.map((task) => <TaskCard task={task} members={members} key={task.id} onOpen={onOpen} />)}
        {tasks.length === 0 && <div className="empty-column">Drop a task here</div>}
      </div>
    </section>
  )
}

export function Modal({ title, children, onClose, className = '' }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className={`modal ${className}`.trim()} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={17} /></button></header>{children}</section></div>
}

export function DeleteTaskDialog({ task, onCancel, onConfirm }) {
  const dialogRef = useRef(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function confirm(event) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    try {
      await onConfirm(task)
    } catch (error) {
      setError(error.message)
      setPending(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal task-delete-dialog"
      aria-labelledby="delete-task-heading"
      aria-describedby="delete-task-copy"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onCancel()
      }}
    >
      <header className="modal-header"><h2 id="delete-task-heading">Delete task?</h2></header>
      <form className="modal-form" onSubmit={confirm}>
        <p id="delete-task-copy" className="modal-copy">Permanently delete <strong>{task.id} {task.title}</strong>?</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="modal-form-actions">
          <button type="button" className="button button-subtle" disabled={pending} onClick={onCancel}>Cancel</button>
          <button type="submit" className="button button-danger" disabled={pending}>{pending ? 'Deleting…' : 'Delete task'}</button>
        </div>
      </form>
    </dialog>
  )
}

export { DndContext }