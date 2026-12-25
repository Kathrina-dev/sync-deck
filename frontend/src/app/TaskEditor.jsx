import { useEffect, useState } from 'react'
import { Editor } from '@monaco-editor/react'
import { MonacoBinding } from 'y-monaco'
import * as Y from 'yjs'
import { SocketIOProvider } from 'y-socket.io'
import { apiServerUrl, getToken } from './api.js'

const editorTheme = 'task-plain-text'

function defineEditorTheme(monaco) {
  const styles = getComputedStyle(document.documentElement)
  const background = styles.getPropertyValue('--bg').trim()

  monaco.editor.defineTheme(editorTheme, {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': background,
      'editorGutter.background': background,
      'editor.foreground': styles.getPropertyValue('--text').trim(),
    },
  })
}

export default function TaskEditor({ task, username }) {
  const [editorInstance, setEditorInstance] = useState(null)
  const [synced, setSynced] = useState(false)
  const [connectionError, setConnectionError] = useState('')

  useEffect(() => {
    if (!editorInstance) return undefined

    const doc = new Y.Doc()
    const text = doc.getText('monaco')
    const provider = new SocketIOProvider(apiServerUrl(), task.serverId, doc, {
      autoConnect: false,
      disableBc: true,
      auth: { token: getToken() },
    })
    const binding = new MonacoBinding(text, editorInstance.getModel(), new Set([editorInstance]), provider.awareness)
    const syncChanged = (isSynced) => setSynced(isSynced)
    const syncStatus = ({ status }) => {
      if (status === 'connected') setConnectionError('')
      else setSynced(false)
    }
    const onConnectionError = (error) => setConnectionError(error.message)

    provider.on('sync', syncChanged)
    provider.on('status', syncStatus)
    provider.on('connection-error', onConnectionError)
    provider.awareness.setLocalStateField('user', { username, color: '#9b8cff' })
    provider.connect()

    return () => {
      provider.off('sync', syncChanged)
      provider.off('status', syncStatus)
      provider.off('connection-error', onConnectionError)
      binding.destroy()
      provider.destroy()
      provider.socket.disconnect()
      doc.destroy()
    }
  }, [editorInstance, task.serverId, username])

  return (
    <section className="editor-workspace" aria-label="Collaborative task document">
      <div className="monaco-frame">
        <Editor
          height="100%"
          language="plaintext"
          theme={editorTheme}
          beforeMount={defineEditorTheme}
          onMount={setEditorInstance}
          options={{
            ariaLabel: 'Task document',
            readOnly: !synced,
            automaticLayout: true,
            lineNumbers: 'off',
            glyphMargin: false,
            folding: false,
            lineDecorationsWidth: 12,
            minimap: { enabled: false },
            fontFamily: 'DM Sans, sans-serif',
            fontSize: 14,
            lineHeight: 22,
            padding: { top: 12, bottom: 12 },
            wordWrap: 'on',
            scrollBeyondLastLine: false,
            renderLineHighlight: 'none',
            occurrencesHighlight: 'off',
            selectionHighlight: false,
            matchBrackets: 'never',
            links: false,
            quickSuggestions: false,
            wordBasedSuggestions: 'off',
            overviewRulerLanes: 0,
            scrollbar: { verticalScrollbarSize: 8, horizontal: 'hidden' },
          }}
        />
      </div>
      <span className="editor-save-state" role="status">{connectionError || (synced ? 'Synced' : 'Waiting for sync')}</span>
    </section>
  )
}
