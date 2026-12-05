
import './App.css'
import { Editor } from '@monaco-editor/react'
import { MonacoBinding } from 'y-monaco'
import { useState, useRef, useMemo, useEffect } from 'react'
import * as Y from 'yjs'
import { SocketIOProvider } from 'y-socket.io'

function App() {

  const editorRef = useRef(null)
  const [username, setUsername] = useState(() => { {
    const params = new URLSearchParams(window.location.search)
    return params.get('username') || ''
  }})  
  const {users, setUsers} = useState([])

  const ydoc = useMemo(() => new Y.Doc(), [])
  const ytext = useMemo(() => ydoc.getText('monaco'), [ydoc])

  const handleMount = (editor) => {
    editorRef.current = editor
  }

  const handleJoin = (e) => {
    e.preventDefault()
    setUsername(e.target.username.value)
    window.history.pushState({}, '', `?username=${e.target.username.value}`)
  }

  useEffect(() => {
    if(username && editorRef.current) {
      const provider = new SocketIOProvider('http://localhost:3000', 'monaco', ydoc, {
        autoconnect: true,
      })

      provider.awareness.setLocalStateField('user', { username})
      const states = Array.from(provider.awareness.getStates().values())
      setUsers(states.filter(state => state.user && state.user.username).map(state => state.user))
      provider.awareness.on('change', () => {
        const states = Array.from(provider.awareness.getStates().values())
        setUsers(states.filter(state => state.user && state.user.username).map(state => state.user))
      })

      function handleBeforeUnload() {
        provider.awareness.setLocalStateField("user", null)
      }

      window.addEventListener("beforeunload", handleBeforeUnload)

      const monacoBinding = new MonacoBinding(
        ytext, 
        editorRef.current.getModel(), 
        new Set([editorRef.current]), 
        provider.awareness
      )

      return () => {
        monacoBinding.destroy()
        provider.disconnect()
        window.removeEventListener("beforeunload", handleBeforeUnload)
      }
    }
  }, [editorRef.current, username])

  if (!username) {
    return (
      <main className="flex flex-col items-center justify-center h-screen bg-gray-950">
        <form 
        className="username-container rounded-lg p-8 bg-gray-800"
        onSubmit={handleJoin}>
          <input
            className="p-2 rounded border border-gray-300"
            type="text"
            placeholder="Enter your username"
            name="username"
          />
          <button className= "p-2 bg-blue-500 text-white rounded">Join</button>
        </form>
      </main>
    )
  }

  return (
    <>
      <Editor
        height="100vh"
        defaultLanguage="javascript"
        defaultValue="// some comment"
        onMount={handleMount}
      />
    </>
  )
}

export default App
