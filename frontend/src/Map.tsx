import React, { useEffect, useRef, useState } from 'react'
import { Loader } from '@googlemaps/js-api-loader'

type LatLng = { lat: number, lng: number }

type MapProps = {
  center?: LatLng
  zoom?: number
  onReady?: (map: google.maps.Map) => void
}

export function Map({ center = { lat: 50.45, lng: 30.5234 }, zoom = 10, onReady }: MapProps) {
  const divRef = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState<string>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GMAPS_API_KEY as string | undefined
    
    if (!apiKey || apiKey.trim() === '') {
      setError('API ключ Google Maps не налаштовано')
      setLoading(false)
      return
    }

    const loader = new Loader({ 
      apiKey: apiKey, 
      libraries: [],
      version: 'weekly'
    })
    
    let isMounted = true
    setLoading(true)
    setError('')

    loader.load()
      .then(() => {
        if (!isMounted || !divRef.current) return
        
        try {
          const map = new google.maps.Map(divRef.current, {
            center: { lat: center.lat, lng: center.lng },
            zoom,
            mapTypeId: 'roadmap',
            disableDefaultUI: false,
            zoomControl: true,
            mapTypeControl: true,
            scaleControl: true,
            streetViewControl: true,
            rotateControl: true,
            fullscreenControl: true,
            styles: [
              { elementType: 'geometry', stylers: [{ color: '#0f1419' }] },
              { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
              { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
              { elementType: 'labels.text.stroke', stylers: [{ color: '#0f1419' }] },
              { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#1a1f26' }] },
              { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#111827' }] },
              { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#0b1323' }] },
              { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1f2937' }] },
              { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#111827' }] },
              { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b3a4b' }] }
            ]
          })
          onReady?.(map)
          setLoading(false)
        } catch (err: any) {
          console.error('Error creating map:', err)
          setError('Помилка ініціалізації карти: ' + (err.message || 'Невідома помилка'))
          setLoading(false)
        }
      })
      .catch((err: any) => {
        console.error('Error loading Google Maps:', err)
        if (!isMounted) return
        
        if (err.message && err.message.includes('InvalidKeyMapError')) {
          setError('Невірний API ключ Google Maps. Перевірте налаштування.')
        } else if (err.message && err.message.includes('RefererNotAllowedMapError')) {
          setError('Домен не дозволено для цього API ключа. Перевірте налаштування в Google Cloud Console.')
        } else {
          setError('Помилка завантаження Google Maps: ' + (err.message || 'Невідома помилка'))
        }
        setLoading(false)
      })

    return () => { 
      isMounted = false 
    }
  }, [center.lat, center.lng, zoom, onReady])

  if (error) {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f1419',
        color: '#f3f4f6',
        padding: '40px',
        textAlign: 'center',
        gap: '20px'
      }}>
        <div style={{ fontSize: '64px' }}>🗺️</div>
        <div style={{ fontSize: '20px', fontWeight: '600', color: '#f87171' }}>Помилка завантаження карти</div>
        <div style={{ fontSize: '16px', color: '#9ca3af', maxWidth: '600px' }}>{error}</div>
        <div style={{
          background: '#1a1f26',
          border: '2px solid #374151',
          borderRadius: '12px',
          padding: '20px',
          maxWidth: '600px',
          textAlign: 'left',
          fontSize: '14px',
          lineHeight: '1.6'
        }}>
          <div style={{ fontWeight: '600', marginBottom: '12px', color: '#60a5fa' }}>📋 Як налаштувати Google Maps API:</div>
          <ol style={{ margin: '0', paddingLeft: '20px', color: '#d1d5db' }}>
            <li>Перейдіть на <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa' }}>Google Cloud Console</a></li>
            <li>Створіть новий проект або оберіть існуючий</li>
            <li>Увімкніть "Maps JavaScript API"</li>
            <li>Створіть API ключ в розділі "Credentials"</li>
            <li>Обмежте API ключ (рекомендовано): додайте ваш домен до HTTP referrers</li>
            <li>Створіть файл <code style={{ background: '#0f1419', padding: '2px 6px', borderRadius: '4px' }}>frontend/.env</code> з рядком:</li>
          </ol>
          <div style={{
            background: '#0f1419',
            padding: '12px',
            borderRadius: '8px',
            marginTop: '12px',
            fontFamily: 'monospace',
            fontSize: '13px',
            border: '1px solid #374151'
          }}>
            VITE_GMAPS_API_KEY=ваш_api_ключ_тут
          </div>
          <div style={{ marginTop: '12px', fontSize: '13px', color: '#9ca3af' }}>
            💡 Після додавання API ключа перезапустіть сервер розробки
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f1419',
        color: '#9ca3af',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <div style={{ fontSize: '48px' }}>🗺️</div>
        <div style={{ fontSize: '16px' }}>Завантаження карти...</div>
      </div>
    )
  }

  return <div ref={divRef} style={{ width: '100%', height: '100%' }} />
}


