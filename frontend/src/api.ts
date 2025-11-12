export type ApiClient = {
  setToken: (token: string) => void
  getToken: () => string | null
  get: <T>(path: string) => Promise<T>
  post: <T>(path: string, body: any) => Promise<T>
  delete: <T>(path: string) => Promise<T>
  login: (username: string, password: string) => Promise<{ access_token: string }>
  register: (username: string, email: string, password: string) => Promise<{ id: number, username: string }>
}

export function createApi(): ApiClient {
  let token: string | null = localStorage.getItem('auth_token')
  
  return {
    setToken(t: string) { 
      token = t
      if (t) {
        localStorage.setItem('auth_token', t)
      } else {
        localStorage.removeItem('auth_token')
      }
    },
    getToken() { return token },
    async get(path) {
      const res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      if (!res.ok) {
        const error = await res.text().catch(() => res.statusText)
        throw new Error(error || `${res.status}`)
      }
      return res.json()
    },
    async post(path, body) {
      const res = await fetch(path, { method: 'POST', headers: {
        'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {})
      }, body: JSON.stringify(body) })
      if (!res.ok) {
        const error = await res.text().catch(() => res.statusText)
        throw new Error(error || `${res.status}`)
      }
      return res.json()
    },
    async delete(path) {
      const res = await fetch(path, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : {} })
      if (!res.ok) {
        const error = await res.text().catch(() => res.statusText)
        throw new Error(error || `${res.status}`)
      }
      return res.json()
    },
    async login(username: string, password: string) {
      const formData = new URLSearchParams()
      formData.append('username', username)
      formData.append('password', password)
      const res = await fetch('/api/auth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      })
      if (!res.ok) {
        const error = await res.text().catch(() => res.statusText)
        throw new Error(error || 'Невірний логін або пароль')
      }
      const data = await res.json()
      this.setToken(data.access_token)
      return data
    },
    async register(username: string, email: string, password: string) {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email: email || null, password })
      })
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ detail: res.statusText }))
        throw new Error(errorData.detail || 'Помилка реєстрації')
      }
      return res.json()
    }
  }
}


