import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://meharishs-macbook-pro.taild70b84.ts.net/api',
  headers: { 'Content-Type': 'application/json' },
})

// The backend uses stateless JWT authentication.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fraudgpt_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const authApi = {
  me: () => api.get('/users/me'),
  login: (payload) => api.post('/auth/login', payload),
  register: (payload) => api.post('/auth/register', payload),
}

export const chatApi = {
  // GET /api/chats returns ConversationResponse[] directly.
  list: () => api.get('/chats'),
  // GET /api/chats/{id}/messages returns MessageResponse[] directly.
  get: (id) => api.get(`/chats/${id}/messages`),
  // POST /api/chats returns one ConversationResponse.
  create: () => api.post('/chats'),
  // POST /api/chats/{id}/messages returns MessageResponse[].
  send: (id, payload) => api.post(`/chats/${id}/messages`, payload),

  // POST streaming endpoint: fetch is used because EventSource cannot send
  // both a POST body and the Authorization header required by this backend.
  stream: async (id, payload, { onToken, onDone, signal } = {}) => {
    const token = localStorage.getItem('fraudgpt_token')
    const response = await fetch(
      `${api.defaults.baseURL}/chats/${id}/messages/stream`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
        signal,
      }
    )

    if (!response.ok) {
      const body = await response.text()
      throw new Error(body || `Chat request failed (${response.status}).`)
    }
    if (!response.body) throw new Error('The browser did not provide a response stream.')

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let currentEvent = 'message'
    let dataLines = []
    let completedMessage = null

    const dispatch = () => {
      if (!dataLines.length) {
        currentEvent = 'message'
        return
      }
      const data = dataLines.join('\n')
      if (currentEvent === 'token') {
        onToken?.(data)
      } else if (currentEvent === 'done') {
        try {
          completedMessage = JSON.parse(data)
        } catch {
          completedMessage = null
        }
        onDone?.(completedMessage)
      } else if (currentEvent === 'error') {
        throw new Error(data)
      }
      currentEvent = 'message'
      dataLines = []
    }

    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')

        let boundary
        while ((boundary = buffer.indexOf('\n\n')) !== -1) {
          const block = buffer.slice(0, boundary)
          buffer = buffer.slice(boundary + 2)
          for (const line of block.split('\n')) {
            if (!line || line.startsWith(':')) continue
            if (line.startsWith('event:')) currentEvent = line.slice(6).trim()
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
          }
          dispatch()
        }
      }

      buffer += decoder.decode()
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) {
          if (line.startsWith('event:')) currentEvent = line.slice(6).trim()
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
        }
        dispatch()
      }
    } catch (error) {
      await reader.cancel().catch(() => {})
      throw error
    }

    return completedMessage
  },
}

export default api
