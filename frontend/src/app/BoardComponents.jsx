import { DndContext, useDraggable, useDroppable } from '@dnd-kit/core'
import {
  CalendarDays,
  GripVertical,
  MessageSquare,
  MoreHorizontal,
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

export function TaskCard({ task, members, onOpen, onDelete }) {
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
        <Avatar person={task.assignee} members={members} small />
      </div>
    </article>
  )
}

export function KanbanColumn({ column, tasks, members, onOpen, onDelete, onAdd }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  return (
    <section className={`kanban-column${isOver ? ' is-over' : ''}`} ref={setNodeRef}>
      <header className="column-header">
        <span className={`column-dot dot-${column.color}`} />
        <h2>{column.label}</h2><span className="column-count">{tasks.length}</span>
        <button className="icon-button column-add" title={`Add task to ${column.label}`} onClick={() => onAdd(column.id)}><Plus size={15} /></button>
      </header>
      <div className="task-list">
        {tasks.map((task) => <TaskCard task={task} members={members} key={task.id} onOpen={onOpen} onDelete={onDelete} />)}
        {tasks.length === 0 && <div className="empty-column">Drop a task here</div>}
        <button className="add-task-inline" onClick={() => onAdd(column.id)}><Plus size={14} /> Add task</button>
      </div>
    </section>
  )
}

export function Modal({ title, children, onClose }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal" role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={17} /></button></header>{children}</section></div>
}

export { DndContext }