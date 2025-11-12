import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Map } from './Map'
import { createApi } from './api'

type FeedMessage = {
  id: string
  timestamp: number
  data: any
  raw: string
}

type Device = {
  id: number
  name: string | null
  imei: string | null
  owner_id: number | null
  protocol: string | null
  status: string | null
  api_key: string | null
}

type Geofence = {
  id: number
  name: string
  owner_id: number | null
  params: any
}

function App() {
  const [activeTab, setActiveTab] = useState<'map' | 'history' | 'feed' | 'devices' | 'geofences'>('map')
  const [feed, setFeed] = useState<FeedMessage[]>([])
  const [token, setToken] = useState<string>('')
  const [deviceId, setDeviceId] = useState<string>('')
  const [from, setFrom] = useState<string>('')
  const [to, setTo] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>('')
  const [success, setSuccess] = useState<string>('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [showRegister, setShowRegister] = useState(false)
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [registerUsername, setRegisterUsername] = useState('')
  const [registerEmail, setRegisterEmail] = useState('')
  const [registerPassword, setRegisterPassword] = useState('')
  const [registerPasswordConfirm, setRegisterPasswordConfirm] = useState('')
  const [devices, setDevices] = useState<Device[]>([])
  const [geofences, setGeofences] = useState<Geofence[]>([])
  const [newDeviceName, setNewDeviceName] = useState('')
  const [newDeviceImei, setNewDeviceImei] = useState('')
  const [newGeofenceName, setNewGeofenceName] = useState('')
  const [newGeofenceWkt, setNewGeofenceWkt] = useState('')
  const mapRef = useRef<google.maps.Map | null>(null)
  const markersRef = useRef<Record<string, google.maps.Marker>>({})
  const historyPolylineRef = useRef<google.maps.Polyline | null>(null)
  const geofencePolysRef = useRef<google.maps.Polygon[]>([])
  const drawingManagerRef = useRef<google.maps.drawing.DrawingManager | null>(null)
  const api = useMemo(() => createApi(), [])

  useEffect(() => { 
    const savedToken = api.getToken()
    if (savedToken) {
      setToken(savedToken)
      setIsAuthenticated(true)
    }
  }, [api])

  useEffect(() => { 
    if (token) {
      api.setToken(token)
      setIsAuthenticated(!!token)
    }
  }, [token, api])

  useEffect(() => {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data)
        const msg: FeedMessage = {
          id: `${Date.now()}-${Math.random()}`,
          timestamp: Date.now(),
          data,
          raw: evt.data
        }
        setFeed(prev => [msg, ...prev].slice(0, 200))
        
        if (data.type === 'position' && data.lat && data.lon && data.device_id) {
          const key = String(data.device_id)
          const pos = { lat: data.lat as number, lng: data.lon as number }
          const existing = markersRef.current[key]
          if (existing) existing.setPosition(pos)
          else if (mapRef.current) {
            const marker = new google.maps.Marker({ 
              map: mapRef.current, 
              position: pos, 
              title: `Пристрій ${key}`, 
              icon: {
                path: google.maps.SymbolPath.CIRCLE, 
                scale: 12, 
                fillColor: '#60a5fa', 
                fillOpacity: 1, 
                strokeColor: '#ffffff', 
                strokeWeight: 3
              },
              animation: google.maps.Animation.DROP
            })
            markersRef.current[key] = marker
          }
        }
        if (data.type === 'event' && data.event_type && data.device_id) {
          const key = String(data.device_id)
          const marker = markersRef.current[key]
          if (marker && mapRef.current) {
            const text = data.event_type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())
            const iw = new google.maps.InfoWindow({ 
              content: `<div style="font-weight:700; padding:12px; font-size:16px; color:#1f2937;">${text}</div>` 
            })
            iw.open({ anchor: marker, map: mapRef.current })
            setTimeout(() => iw.close(), 3000)
          }
        }
      } catch {}
    }
    ws.onerror = () => setError('Помилка підключення. Перевірте інтернет-з\'єднання.')
    return () => ws.close()
  }, [])

  function formatDate(date: Date): string {
    return date.toISOString().slice(0, 16)
  }

  function setDateRange(hours: number) {
    const toDate = new Date()
    const fromDate = new Date(toDate.getTime() - hours * 60 * 60 * 1000)
    setFrom(formatDate(fromDate))
    setTo(formatDate(toDate))
  }

  async function loadGeofences() {
    if (!mapRef.current) return
    setLoading(true)
    setError('')
    setSuccess('')
    geofencePolysRef.current.forEach(p => p.setMap(null))
    geofencePolysRef.current = []
    try {
      const geos = await api.get<Array<{ id: number, name: string, wkt: string }>>(`/api/geofences/wkt`)
      geos.forEach(g => {
        const wkt = g.wkt.replace('POLYGON((', '').replace('))', '')
        const coords = wkt.split(',').map(p => p.trim().split(' ').map(Number))
        const path = coords.map(([lon, lat]) => ({ lat, lng: lon }))
        const poly = new google.maps.Polygon({
          paths: path,
          map: mapRef.current!,
          strokeColor: '#60a5fa', 
          strokeOpacity: .9, 
          strokeWeight: 3,
          fillColor: '#60a5fa', 
          fillOpacity: .2
        })
        geofencePolysRef.current.push(poly)
      })
      setSuccess(`Завантажено ${geos.length} геозон на карту!`)
      setTimeout(() => setSuccess(''), 3000)
      setError('')
    } catch (e: any) {
      setError('Не вдалося завантажити зони. Перевірте код доступу або зверніться до адміністратора.')
    } finally {
      setLoading(false)
    }
  }

  async function loadHistory() {
    if (!mapRef.current || !deviceId || !from || !to) {
      setError('Будь ласка, заповніть всі поля: номер пристрою, дату початку та дату кінця')
      return
    }
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const fromISO = new Date(from).toISOString()
      const toISO = new Date(to).toISOString()
      const res = await api.get<{ points: { lat: number, lon: number }[] }>(
        `/api/history/devices/${deviceId}?from=${encodeURIComponent(fromISO)}&to=${encodeURIComponent(toISO)}&limit=5000`
      )
      const path = res.points.map(p => ({ lat: Number(p.lat), lng: Number(p.lon) }))
      if (!path.length) {
        setError('Не знайдено даних для цього пристрою та періоду часу. Спробуйте інший період або перевірте номер пристрою.')
        return
      }
      if (historyPolylineRef.current) historyPolylineRef.current.setMap(null)
      historyPolylineRef.current = new google.maps.Polyline({ 
        path, 
        map: mapRef.current, 
        strokeColor: '#34d399', 
        strokeOpacity: 0.9, 
        strokeWeight: 5 
      })
      const bounds = path.reduce((b, p) => (b.extend(p), b), new google.maps.LatLngBounds(path[0], path[0]))
      mapRef.current.fitBounds(bounds)
      setSuccess(`Завантажено ${path.length} точок маршруту!`)
      setTimeout(() => setSuccess(''), 3000)
      setError('')
    } catch (e: any) {
      setError('Не вдалося завантажити історію. Перевірте номер пристрою та дати, або переконайтеся, що у вас є доступ.')
    } finally {
      setLoading(false)
    }
  }

  function formatFeedMessage(msg: FeedMessage): string {
    try {
      const { type, device_id, lat, lon, event_type, speed, heading, ...rest } = msg.data
      const parts: string[] = []
      if (device_id) parts.push(`Пристрій: ${device_id}`)
      if (lat && lon) parts.push(`Місце: ${lat.toFixed(4)}, ${lon.toFixed(4)}`)
      if (speed !== undefined) parts.push(`Швидкість: ${speed.toFixed(1)} км/год`)
      if (heading !== undefined) parts.push(`Напрямок: ${heading.toFixed(0)}°`)
      if (event_type) {
        const eventText = event_type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())
        parts.push(`Подія: ${eventText}`)
      }
      if (Object.keys(rest).length > 0 && Object.keys(rest).filter(k => !['timestamp', 'sat'].includes(k)).length > 0) {
        const extraData = Object.entries(rest)
          .filter(([k]) => !['timestamp', 'sat'].includes(k))
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ')
        if (extraData) parts.push(`Інше: ${extraData}`)
      }
      return parts.length > 0 ? parts.join(' • ') : 'Повідомлення від пристрою'
    } catch {
      return 'Не вдалося розшифрувати повідомлення'
    }
  }

  async function handleLogin() {
    setError('')
    setLoading(true)
    try {
      await api.login(loginUsername, loginPassword)
      const newToken = api.getToken()
      if (newToken) {
        setToken(newToken)
        setIsAuthenticated(true)
        setShowLogin(false)
        setLoginUsername('')
        setLoginPassword('')
        setSuccess('Успішно ввійшли в систему!')
        setTimeout(() => setSuccess(''), 3000)
        // Автоматично завантажити дані після входу
        if (activeTab === 'devices') loadDevices()
        if (activeTab === 'geofences') loadGeofencesList()
      }
    } catch (e: any) {
      setError(e.message || 'Помилка авторизації')
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister() {
    if (registerPassword !== registerPasswordConfirm) {
      setError('Паролі не співпадають')
      return
    }
    if (registerPassword.length < 6) {
      setError('Пароль повинен містити мінімум 6 символів')
      return
    }
    if (registerUsername.length < 3) {
      setError('Ім\'я користувача повинно містити мінімум 3 символи')
      return
    }
    setError('')
    setLoading(true)
    try {
      await api.register(registerUsername, registerEmail, registerPassword)
      setSuccess('Реєстрація успішна! Тепер можете увійти в систему.')
      setTimeout(() => {
        setShowRegister(false)
        setShowLogin(true)
        setRegisterUsername('')
        setRegisterEmail('')
        setRegisterPassword('')
        setRegisterPasswordConfirm('')
        setSuccess('')
      }, 2000)
    } catch (e: any) {
      setError(e.message || 'Помилка реєстрації')
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    api.setToken('')
    setToken('')
    setIsAuthenticated(false)
    setSuccess('Ви вийшли з системи')
    setTimeout(() => setSuccess(''), 3000)
  }

  async function loadDevices() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get<Device[]>('/api/devices')
      setDevices(data)
    } catch (e: any) {
      setError('Не вдалося завантажити пристрої. Перевірте код доступу.')
    } finally {
      setLoading(false)
    }
  }

  async function createDevice() {
    if (!newDeviceName && !newDeviceImei) {
      setError('Введіть хоча б назву або IMEI пристрою')
      return
    }
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const device = await api.post<Device>('/api/devices', {
        name: newDeviceName || null,
        imei: newDeviceImei || null,
        owner_id: null,
        protocol: null
      })
      setDevices([...devices, device])
      setNewDeviceName('')
      setNewDeviceImei('')
      if (device.api_key) {
        setSuccess(`Пристрій успішно створено! API ключ: ${device.api_key.substring(0, 20)}...`)
      } else {
        setSuccess('Пристрій успішно створено!')
      }
      setTimeout(() => setSuccess(''), 5000)
    } catch (e: any) {
      setError(e.message || 'Не вдалося створити пристрій')
    } finally {
      setLoading(false)
    }
  }

  async function loadGeofencesList() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get<Geofence[]>('/api/geofences')
      setGeofences(data)
    } catch (e: any) {
      setError('Не вдалося завантажити геозони. Перевірте код доступу.')
    } finally {
      setLoading(false)
    }
  }

  async function createGeofence() {
    if (!newGeofenceName || !newGeofenceWkt) {
      setError('Введіть назву та WKT геозони')
      return
    }
    setLoading(true)
    setError('')
    try {
      const geofence = await api.post<Geofence>('/api/geofences', {
        name: newGeofenceName,
        wkt: newGeofenceWkt,
        owner_id: null,
        params: null
      })
      setGeofences([...geofences, geofence])
      setNewGeofenceName('')
      setNewGeofenceWkt('')
      setSuccess('Геозону успішно створено!')
      setTimeout(() => setSuccess(''), 3000)
      await loadGeofences()
    } catch (e: any) {
      setError(e.message || 'Не вдалося створити геозону')
    } finally {
      setLoading(false)
    }
  }

  async function deleteGeofence(id: number) {
    if (!confirm('Ви впевнені, що хочете видалити цю геозону?')) return
    setLoading(true)
    setError('')
    try {
      await api.delete(`/api/geofences/${id}`)
      setGeofences(geofences.filter(g => g.id !== id))
      setSuccess('Геозону успішно видалено!')
      setTimeout(() => setSuccess(''), 3000)
      await loadGeofences()
    } catch (e: any) {
      setError(e.message || 'Не вдалося видалити геозону')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-badge"></span>
          <span className="brand-text">Моніторинг транспорту</span>
        </div>
        <div className="toolbar">
          {isAuthenticated ? (
            <>
              <span className="user-info">Користувач увійшов</span>
              <button 
                className="button secondary" 
                onClick={handleLogout}
                title="Вийти з системи"
              >
                <span className="button-icon">🚪</span>
                Вийти
              </button>
            </>
          ) : (
            <>
              <button 
                className="button secondary" 
                onClick={() => setShowLogin(true)}
                title="Увійти в систему"
              >
                <span className="button-icon">🔐</span>
                Увійти
              </button>
              <button 
                className="button" 
                onClick={() => setShowRegister(true)}
                title="Зареєструватися"
              >
                <span className="button-icon">📝</span>
                Реєстрація
              </button>
            </>
          )}
        </div>
      </header>
      
      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => setActiveTab('map')}
          title="Переглянути карту з пристроями"
          aria-label="Відкрити карту з пристроями"
          aria-pressed={activeTab === 'map'}
        >
          <span className="tab-icon" aria-hidden="true">🗺️</span>
          <span>Карта</span>
        </button>
        <button 
          className={`tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
          title="Переглянути історію переміщень"
          aria-label="Відкрити історію переміщень"
          aria-pressed={activeTab === 'history'}
        >
          <span className="tab-icon" aria-hidden="true">📊</span>
          <span>Історія</span>
        </button>
        <button 
          className={`tab ${activeTab === 'feed' ? 'active' : ''}`}
          onClick={() => setActiveTab('feed')}
          title="Переглянути живі повідомлення"
          aria-label="Відкрити живі повідомлення"
          aria-pressed={activeTab === 'feed'}
        >
          <span className="tab-icon" aria-hidden="true">📡</span>
          <span>Повідомлення</span>
        </button>
        {isAuthenticated && (
          <>
            <button 
              className={`tab ${activeTab === 'devices' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('devices')
                if (devices.length === 0) loadDevices()
              }}
              title="Управління пристроями"
              aria-label="Управління пристроями"
              aria-pressed={activeTab === 'devices'}
            >
              <span className="tab-icon" aria-hidden="true">📱</span>
              <span>Пристрої</span>
            </button>
            <button 
              className={`tab ${activeTab === 'geofences' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('geofences')
                if (geofences.length === 0) loadGeofencesList()
              }}
              title="Управління геозонами"
              aria-label="Управління геозонами"
              aria-pressed={activeTab === 'geofences'}
            >
              <span className="tab-icon" aria-hidden="true">📍</span>
              <span>Геозони</span>
            </button>
          </>
        )}
      </div>

      <div className="main-content">
        {activeTab === 'map' && (
          <div className="map-container">
            <div className="map-wrap">
              <Map onReady={(m) => { mapRef.current = m }} />
            </div>
            <div className="map-sidebar">
              <div className="panel">
                <div className="panel-header">Швидкі дії</div>
                <div className="panel-body">
                  {success && (
                    <div className="success-message">
                      <span>✅</span>
                      <span>{success}</span>
                    </div>
                  )}
                  {error && (
                    <div className="error-message">
                      <span>⚠️</span>
                      <span>{error}</span>
                    </div>
                  )}
                  <button 
                    className="button full-width" 
                    onClick={() => {
                      setError('')
                      setSuccess('')
                      if (isAuthenticated) {
                        loadGeofences()
                      } else {
                        setError('Потрібно увійти в систему для завантаження геозон')
                      }
                    }} 
                    disabled={loading || !isAuthenticated}
                  >
                    <span className="button-icon">📍</span>
                    {loading ? 'Завантаження...' : 'Завантажити зони'}
                  </button>
                  <div className="info-box">
                    <strong>Активні пристрої</strong>
                    <div className="info-box-value">{Object.keys(markersRef.current).length}</div>
                    <div>Пристроїв на карті зараз</div>
                  </div>
                  <div className="info-box">
                    <strong>Геозони</strong>
                    <div className="info-box-value">{geofencePolysRef.current.length}</div>
                    <div>Зон завантажено</div>
                  </div>
                  <div className="help-text">
                    💡 Підказка: На карті відображаються пристрої синіми точками. Натисніть на кнопку вище, щоб завантажити зони (потребує входу в систему).
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="history-container">
        <div className="panel">
              <div className="panel-header">Налаштування історії</div>
          <div className="panel-body">
                {error && (
                  <div className="error-message">
                    <span>⚠️</span>
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div className="success-message">
                    <span>✅</span>
                    <span>{success}</span>
                  </div>
                )}
                <div className="field">
                  <label className="label" htmlFor="device-id">Номер пристрою</label>
                  <input 
                    id="device-id"
                    className="input" 
                    placeholder="Введіть номер пристрою (наприклад: 1)" 
                    value={deviceId} 
                    onChange={e => setDeviceId(e.target.value)}
                    type="number"
                    title="Введіть номер пристрою, історію якого ви хочете побачити"
                    aria-label="Номер пристрою"
                    aria-describedby="device-id-help"
                  />
                  <div id="device-id-help" className="input-help">Введіть унікальний номер пристрою</div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="from-date">Початок періоду</label>
                  <input 
                    id="from-date"
                    className="input" 
                    type="datetime-local"
                    value={from} 
                    onChange={e => setFrom(e.target.value)}
                    title="Оберіть дату та час початку періоду"
                    aria-label="Дата та час початку періоду"
                    aria-describedby="from-date-help"
                  />
                  <div id="from-date-help" className="input-help">Дата та час, з якого починати пошук</div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="to-date">Кінець періоду</label>
                  <input 
                    id="to-date"
                    className="input" 
                    type="datetime-local"
                    value={to} 
                    onChange={e => setTo(e.target.value)}
                    title="Оберіть дату та час кінця періоду"
                    aria-label="Дата та час кінця періоду"
                    aria-describedby="to-date-help"
                  />
                  <div id="to-date-help" className="input-help">Дата та час, до якого шукати</div>
                </div>
            <div className="field">
                  <label className="label">Швидкий вибір</label>
                  <div className="quick-dates">
                    <button className="button small" onClick={() => setDateRange(1)} title="Остання година">
                      <span>⏱️</span> 1 год
                    </button>
                    <button className="button small" onClick={() => setDateRange(6)} title="Останні 6 годин">
                      <span>⏱️</span> 6 год
                    </button>
                    <button className="button small" onClick={() => setDateRange(24)} title="Останні 24 години">
                      <span>⏱️</span> 24 год
                    </button>
                    <button className="button small" onClick={() => setDateRange(168)} title="Останні 7 днів">
                      <span>📅</span> 7 днів
                    </button>
                  </div>
                  <div className="input-help">Натисніть на кнопку, щоб швидко вибрати період</div>
                </div>
                <button 
                  className="button full-width" 
                  onClick={loadHistory}
                  disabled={loading || !deviceId || !from || !to}
                  title="Завантажити історію переміщень на карту"
                >
                  <span className="button-icon">📊</span>
                  {loading ? 'Завантаження...' : 'Завантажити історію'}
                </button>
                <div className="help-text">
                  💡 Підказка: Спочатку виберіть номер пристрою та період часу. Потім натисніть кнопку "Завантажити історію", щоб побачити маршрут на карті зеленою лінією.
                </div>
              </div>
            </div>
            <div className="map-container">
              <div className="map-wrap">
                <Map onReady={(m) => { mapRef.current = m }} />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'feed' && (
          <div className="feed-container">
            <div className="panel">
              <div className="panel-header">
                <span>Живі повідомлення</span>
                <span className="feed-count">{feed.length} повідомлень</span>
              </div>
              <div className="panel-body feed-body">
                {feed.length === 0 ? (
                  <div className="empty-state">
                    <div>
                      <div style={{ fontSize: '48px', marginBottom: '16px' }}>📡</div>
                      <div>Очікування повідомлень...</div>
                      <div style={{ marginTop: '12px', fontSize: '14px', opacity: 0.7 }}>
                        Повідомлення від пристроїв з'являться тут автоматично
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="feed-list">
                    {feed.map(msg => (
                      <div key={msg.id} className="feed-item">
                        <div className="feed-time">
                          {new Date(msg.timestamp).toLocaleTimeString('uk-UA', { 
                            hour: '2-digit', 
                            minute: '2-digit', 
                            second: '2-digit' 
                          })}
                        </div>
                        <div className="feed-content">
                          {formatFeedMessage(msg)}
                        </div>
                        {msg.data.type && (
                          <div className={`feed-badge ${msg.data.type === 'position' ? 'feed-badge-position' : msg.data.type === 'event' ? 'feed-badge-event' : ''}`}>
                            {msg.data.type === 'position' ? '📍 Позиція' : msg.data.type === 'event' ? '🔔 Подія' : msg.data.type}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'devices' && (
          <div className="devices-container">
            <div className="panel">
              <div className="panel-header">
                <span>Управління пристроями</span>
                <button className="button small" onClick={loadDevices} disabled={loading}>
                  <span className="button-icon">🔄</span>
                  Оновити
                </button>
              </div>
              <div className="panel-body">
                {error && (
                  <div className="error-message">
                    <span>⚠️</span>
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div className="success-message">
                    <span>✅</span>
                    <span>{success}</span>
                  </div>
                )}
              <div className="field">
                  <label className="label">Додати новий пристрій</label>
                  <input 
                    className="input" 
                    placeholder="Назва пристрою (необов'язково)" 
                    value={newDeviceName} 
                    onChange={e => setNewDeviceName(e.target.value)}
                  />
                  <input 
                    className="input" 
                    placeholder="IMEI пристрою (необов'язково)" 
                    value={newDeviceImei} 
                    onChange={e => setNewDeviceImei(e.target.value)}
                    style={{ marginTop: '12px' }}
                  />
                  <button 
                    className="button full-width" 
                    onClick={createDevice}
                    disabled={loading}
                    style={{ marginTop: '12px' }}
                  >
                    <span className="button-icon">➕</span>
                    Додати пристрій
                  </button>
                </div>
                <div className="field" style={{ marginTop: '24px' }}>
                  <label className="label">Список пристроїв ({devices.length})</label>
                  {devices.length === 0 ? (
                    <div className="empty-state">
                      <div>
                        <div style={{ fontSize: '48px', marginBottom: '16px' }}>📱</div>
                        <div>Немає пристроїв</div>
                        <div style={{ marginTop: '12px', fontSize: '14px', opacity: 0.7 }}>
                          Додайте новий пристрій вище
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="devices-list">
                      {devices.map(device => (
                        <div key={device.id} className="device-item">
                          <div className="device-info">
                            <strong>Пристрій #{device.id}</strong>
                            {device.name && <div>📱 Назва: {device.name}</div>}
                            {device.imei && <div>🔢 IMEI: {device.imei}</div>}
                            {device.status && (
                              <div>
                                <span className={`status-badge status-${device.status.toLowerCase()}`}>
                                  {device.status === 'active' ? '✅ Активний' : device.status}
                                </span>
                              </div>
                            )}
                            {device.protocol && <div>📡 Протокол: {device.protocol}</div>}
                            {device.api_key && (
                              <div style={{ marginTop: '8px' }}>
                                <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '4px' }}>🔑 API ключ:</div>
                                <div style={{ 
                                  fontFamily: 'monospace', 
                                  fontSize: '12px', 
                                  background: '#0a0d12', 
                                  padding: '8px', 
                                  borderRadius: '6px',
                                  border: '1px solid #374151',
                                  wordBreak: 'break-all',
                                  color: '#f3f4f6'
                                }}>
                                  {device.api_key}
                                </div>
                                <button 
                                  className="button small"
                                  onClick={() => {
                                    navigator.clipboard.writeText(device.api_key || '')
                                    setSuccess('API ключ скопійовано!')
                                    setTimeout(() => setSuccess(''), 2000)
                                  }}
                                  style={{ marginTop: '6px' }}
                                >
                                  <span className="button-icon">📋</span>
                                  Копіювати
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'geofences' && (
          <div className="geofences-container">
            <div className="panel">
              <div className="panel-header">
                <span>Управління геозонами</span>
                <button className="button small" onClick={loadGeofencesList} disabled={loading}>
                  <span className="button-icon">🔄</span>
                  Оновити
                </button>
              </div>
              <div className="panel-body">
                {error && (
                  <div className="error-message">
                    <span>⚠️</span>
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div className="success-message">
                    <span>✅</span>
                    <span>{success}</span>
                  </div>
                )}
                <div className="field">
                  <label className="label">Додати нову геозону</label>
                  <input 
                    className="input" 
                    placeholder="Назва геозони" 
                    value={newGeofenceName} 
                    onChange={e => setNewGeofenceName(e.target.value)}
                  />
                  <textarea 
                    className="input" 
                    placeholder='WKT формат, наприклад: SRID=4326;POLYGON((30.523 50.45, 30.533 50.45, 30.533 50.455, 30.523 50.455, 30.523 50.45))'
                    value={newGeofenceWkt} 
                    onChange={e => setNewGeofenceWkt(e.target.value)}
                    style={{ marginTop: '12px', minHeight: '100px', fontFamily: 'monospace' }}
                  />
                  <div className="input-help" style={{ marginTop: '6px' }}>
                    Введіть геозону у форматі WKT. Приклад: SRID=4326;POLYGON((lon1 lat1, lon2 lat2, lon3 lat3, lon1 lat1))
                  </div>
                  <button 
                    className="button full-width" 
                    onClick={createGeofence}
                    disabled={loading}
                    style={{ marginTop: '12px' }}
                  >
                    <span className="button-icon">➕</span>
                    Додати геозону
                  </button>
                  <button 
                    className="button secondary full-width" 
                    onClick={loadGeofences}
                    disabled={loading}
                    style={{ marginTop: '12px' }}
                  >
                    <span className="button-icon">📍</span>
                    Завантажити на карту
                  </button>
                </div>
                <div className="field" style={{ marginTop: '24px' }}>
                  <label className="label">Список геозон ({geofences.length})</label>
                  {geofences.length === 0 ? (
                    <div className="empty-state">
                      <div>
                        <div style={{ fontSize: '48px', marginBottom: '16px' }}>📍</div>
                        <div>Немає геозон</div>
                        <div style={{ marginTop: '12px', fontSize: '14px', opacity: 0.7 }}>
                          Додайте нову геозону вище
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="geofences-list">
                      {geofences.map(geofence => (
                        <div key={geofence.id} className="geofence-item">
                          <div className="geofence-info">
                            <strong>ID: {geofence.id}</strong>
                            <div>Назва: {geofence.name}</div>
                            {geofence.owner_id && <div>Власник ID: {geofence.owner_id}</div>}
                          </div>
                          <button 
                            className="button small secondary" 
                            onClick={() => deleteGeofence(geofence.id)}
                            disabled={loading}
                          >
                            <span className="button-icon">🗑️</span>
                            Видалити
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {showLogin && (
        <div className="modal-overlay" onClick={() => setShowLogin(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Вхід в систему</h2>
              <button className="modal-close" onClick={() => setShowLogin(false)}>×</button>
            </div>
            <div className="modal-body">
              {error && (
                <div className="error-message">
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}
              {success && (
                <div className="success-message">
                  <span>✅</span>
                  <span>{success}</span>
                </div>
              )}
              <div className="field">
                <label className="label">Ім'я користувача</label>
                <input 
                  className="input" 
                  placeholder="Введіть ім'я користувача" 
                  value={loginUsername} 
                  onChange={e => setLoginUsername(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleLogin()}
                />
              </div>
              <div className="field">
                <label className="label">Пароль</label>
                <input 
                  className="input" 
                  type="password"
                  placeholder="Введіть пароль" 
                  value={loginPassword} 
                  onChange={e => setLoginPassword(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleLogin()}
                />
              </div>
              <button 
                className="button full-width" 
                onClick={handleLogin}
                disabled={loading}
              >
                <span className="button-icon">🔐</span>
                {loading ? 'Вхід...' : 'Увійти'}
              </button>
              <div style={{ marginTop: '16px', textAlign: 'center' }}>
                <button 
                  className="button secondary full-width" 
                  onClick={() => {
                    setShowLogin(false)
                    setShowRegister(true)
                    setError('')
                    setSuccess('')
                  }}
                  disabled={loading}
                >
                  <span className="button-icon">📝</span>
                  Зареєструватися
                </button>
              </div>
              <div className="help-text" style={{ marginTop: '16px' }}>
                💡 Немає акаунту? Натисніть "Зареєструватися" вище
              </div>
            </div>
          </div>
        </div>
      )}

      {showRegister && (
        <div className="modal-overlay" onClick={() => setShowRegister(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Реєстрація</h2>
              <button className="modal-close" onClick={() => setShowRegister(false)}>×</button>
            </div>
            <div className="modal-body">
              {error && (
                <div className="error-message">
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}
              {success && (
                <div className="success-message">
                  <span>✅</span>
                  <span>{success}</span>
                </div>
              )}
              <div className="field">
                <label className="label">Ім'я користувача</label>
                <input 
                  className="input" 
                  placeholder="Введіть ім'я користувача (мінімум 3 символи)" 
                  value={registerUsername} 
                  onChange={e => setRegisterUsername(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleRegister()}
                />
                <div className="input-help">Мінімум 3 символи</div>
              </div>
              <div className="field">
                <label className="label">Email (необов'язково)</label>
                <input 
                  className="input" 
                  type="email"
                  placeholder="Введіть email" 
                  value={registerEmail} 
                  onChange={e => setRegisterEmail(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleRegister()}
                />
              </div>
              <div className="field">
                <label className="label">Пароль</label>
                <input 
                  className="input" 
                  type="password"
                  placeholder="Введіть пароль (мінімум 6 символів)" 
                  value={registerPassword} 
                  onChange={e => setRegisterPassword(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleRegister()}
                />
                <div className="input-help">Мінімум 6 символів</div>
              </div>
              <div className="field">
                <label className="label">Підтвердження пароля</label>
                <input 
                  className="input" 
                  type="password"
                  placeholder="Повторіть пароль" 
                  value={registerPasswordConfirm} 
                  onChange={e => setRegisterPasswordConfirm(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && handleRegister()}
                />
              </div>
              <button 
                className="button full-width" 
                onClick={handleRegister}
                disabled={loading}
              >
                <span className="button-icon">📝</span>
                {loading ? 'Реєстрація...' : 'Зареєструватися'}
              </button>
              <div style={{ marginTop: '16px', textAlign: 'center' }}>
                <button 
                  className="button secondary full-width" 
                  onClick={() => {
                    setShowRegister(false)
                    setShowLogin(true)
                    setError('')
                    setSuccess('')
                  }}
                  disabled={loading}
                >
                  <span className="button-icon">🔐</span>
                  Вже є акаунт? Увійти
                </button>
              </div>
        </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App


