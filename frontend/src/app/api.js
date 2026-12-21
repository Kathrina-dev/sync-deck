const configuredApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const API_BASE_URL = /\/api\/?$/.test(configuredApiUrl) ? configuredApiUrl : `${configuredApiUrl.replace(/\/$/, '')}/api`
const TOKEN_KEY = 'sync-deck-token'

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token)
  else sessionStorage.removeItem(TOKEN_KEY)
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }
  return data
}

export function apiServerUrl() {
  return API_BASE_URL.replace(/\/api\/?$/, '')
}