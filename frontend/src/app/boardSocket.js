import { io } from 'socket.io-client'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
const socketUrl = import.meta.env.VITE_SOCKET_URL || apiUrl.replace(/\/api\/?$/, '')

export function connectBoardSocket(token) {
  return io(socketUrl, {
    auth: { token },
    autoConnect: true,
  })
}