import { useEffect, useState } from 'react'
import { Editor } from '@monaco-editor/react'
import { MonacoBinding } from 'y-monaco'
import * as Y from 'yjs'
import { SocketIOProvider } from 'y-socket.io'
import { Check, ChevronDown, CircleDot, FileCode2, Wifi, WifiOff } from 'lucide-react'
import { apiServerUrl } from './api.js'

const languages = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'json', label: 'JSON' },
  { id: 'markdown', label: 'Markdown' },
]

export default function TaskEditor({ task, username }) {
  const [language, setLanguage] = useState('javascript')
  const [connection, setConnection] = useState('connecting')
  const [editorInstance, setEditorInstance] = useState(null)
  const [activeUsers, setActiveUsers] = useState([])
  const [synced, setSynced] = useState(false)

  useEffect(() => {
    if (!editorInstance) return undefined

    const doc = new Y.Doc()
    const text = doc.getText('monaco')
    const provider = new SocketIOProvider(apiServerUrl(), task.serverId || task.id, doc, { autoConnect: true })
    const binding = new MonacoBinding(text, editorInstance.getModel(), new Set([editorInstance]), provider.awareness)
    const syncStatus = ({ status }) => setConnection(status)
    const syncChanged = (isSynced) => setSynced(isSynced)
    const awarenessChanged = () => {
      const users = Array.from(provider.awareness.getStates().values())
        .map((state) => state.user)
        .filter((user) => user?.username)
      setActiveUsers(users)
    }

    provider.on('status', syncStatus)
    provider.on('sync', syncChanged)
    provider.awareness.setLocalStateField('user', { username, color: '#9b8cff' })
    provider.awareness.on('change', awarenessChanged)
    awarenessChanged()

    return () => {
      provider.awareness.off('change', awarenessChanged)
      provider.off('status', syncStatus)
      provider.off('sync', syncChanged)
      binding.destroy()
      provider.disconnect()
      doc.destroy()
    }
  }, [editorInstance, task.id, task.serverId, username])

  const visibleUsers = activeUsers.length ? activeUsers : [{ username }]
  const onlineCount = activeUsers.length
  const extension = language === 'markdown' ? 'md' : language === 'json' ? 'json' : 'js'

  return (
    <section className="editor-workspace" aria-label="Collaborative task document">
      <div className="editor-heading">
        <div className="editor-title-group">
          <span className="editor-file-icon"><FileCode2 size={15} /></span>
          <div>
            <div className="editor-document-title">{task.id.toLowerCase().replace('-', '_')}_notes.{extension}</div>
            <div className="editor-document-subtitle">Shared task document</div>
          </div>
        </div>
        <div className="editor-presence">
          <div className="avatar-stack editor-avatars" aria-label={`${onlineCount} active editors`}>
            {visibleUsers.map((user, index) => (
              <span className={`avatar avatar-${index % 5}`} title={user.username || user.name} key={`${user.username || user.name}-${index}`}>
                {(user.username || user.name || '?').slice(0, 1).toUpperCase()}
              </span>
            ))}
          </div>
          <span className="editing-count">{connection === 'connected' ? `${onlineCount} editing` : 'You'}</span>
          <span className={`connection-state ${connection === 'connected' ? 'is-connected' : ''}`}>
            {connection === 'connected' ? <Wifi size={13} /> : <WifiOff size={13} />}
            {connection === 'connected' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'Offline'}
          </span>
        </div>
      </div>
      <div className="editor-toolbar">
        <label className="language-select">
          <span className="sr-only">Editor language</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            {languages.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select>
          <ChevronDown size={13} />
        </label>
        <span className="editor-toolbar-divider" />
        <span className="editor-toolbar-status"><CircleDot size={13} /> Yjs document · {task.id}</span>
          <span className={`editor-save-state${synced ? '' : ' is-waiting'}`}>{synced ? <Check size={13} /> : <CircleDot size={13} />}{synced ? 'Synced' : 'Waiting for sync'}</span>
      </div>
      <div className="monaco-frame">
        <Editor
          height="310px"
          language={language}
          theme="vs-dark"
          onMount={(editor) => {
            setEditorInstance(editor)
          }}
          options={{
            automaticLayout: true,
            minimap: { enabled: false },
            fontSize: 13,
            fontFamily: 'JetBrains Mono, monospace',
            lineHeight: 22,
            padding: { top: 16, bottom: 16 },
            scrollBeyondLastLine: false,
            renderLineHighlight: 'gutter',
            lineNumbersMinChars: 3,
            overviewRulerLanes: 0,
            scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
          }}
        />
      </div>
    </section>
  )
}
