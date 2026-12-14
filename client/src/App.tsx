import type { ClientSnap } from '@shared/types'
import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { isMuted, setMuted, unlockAudio } from './audio'
import { GameTable } from './GameTable'
import { HowToPlay } from './howto'
import { onlineServerUrl, resolvePondMode, type PondMode } from './link'
import { Lobby } from './Lobby'
import { createOfflinePond, type OfflineAck, type OfflinePond } from './offline'

const KEY = 'quackspan.session.v1'

interface Session {
  code: string
  playerId: string
  token: string
  name: string
}

type Ack = { ok: true; code?: string; playerId?: string; token?: string } | { ok: false; error?: string }

function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function saveSession(session: Session) {
  sessionStorage.setItem(KEY, JSON.stringify(session))
  const url = new URL(location.href)
  url.searchParams.set('room', session.code)
  history.replaceState(null, '', url)
}

export function App() {
  const [name, setName] = useState(readSession()?.name ?? 'Hen')
  const [code, setCode] = useState(new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '')
  const [snap, setSnap] = useState<ClientSnap | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [howto, setHowto] = useState(false)
  const [muted, setMutedState] = useState(isMuted())
  const [mode, setMode] = useState<PondMode | 'checking'>('checking')
  const socketRef = useRef<Socket | null>(null)
  const pondRef = useRef<OfflinePond | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    let cancelled = false
    void resolvePondMode(ctrl.signal).then((choice) => {
      if (cancelled || ctrl.signal.aborted) return
      if (choice.notice) setToast(choice.notice)
      setMode(choice.mode)
    })
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock)
    return () => {
      cancelled = true
      ctrl.abort()
      window.removeEventListener('pointerdown', unlock)
    }
  }, [])

  useEffect(() => {
    if (mode === 'checking') return
    if (mode === 'offline') {
      const pond = createOfflinePond()
      pondRef.current = pond
      const stop = pond.subscribe((next) => setSnap(next))
      return () => {
        stop()
        pond.dispose()
        pondRef.current = null
      }
    }
    const url = onlineServerUrl()
    const socket = io(url, { autoConnect: false, transports: ['websocket', 'polling'] })
    socketRef.current = socket
    const onState = (next: ClientSnap) => setSnap(next)
    const onError = (payload: { message?: string }) => setToast(payload.message ?? 'The pond refused.')
    socket.on('room:state', onState)
    socket.on('room:error', onError)
    socket.connect()
    const session = readSession()
    const query = new URLSearchParams(location.search).get('room')?.toUpperCase()
    if (session && (!query || query === session.code)) {
      emitOnline(socket, 'room:reconnect', session).then((res) => {
        if (!res.ok) sessionStorage.removeItem(KEY)
      })
    }
    return () => {
      socket.off('room:state', onState)
      socket.off('room:error', onError)
      socket.disconnect()
      socketRef.current = null
    }
  }, [mode])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  function remember(res: Ack) {
    if (!res.ok || !res.code || !res.playerId || !res.token) {
      setToast(res.ok ? 'Could not open the pond.' : res.error ?? 'Could not open the pond.')
      return false
    }
    saveSession({ code: res.code, playerId: res.playerId, token: res.token, name })
    return true
  }

  async function request(event: string, payload: unknown): Promise<Ack> {
    if (mode === 'offline') {
      const pond = pondRef.current
      if (!pond) return { ok: false, error: 'The pond is still waking.' }
      return pond.handle(event, payload)
    }
    const socket = socketRef.current
    if (!socket) return { ok: false, error: 'The pond server is not connected.' }
    return emitOnline(socket, event, payload)
  }

  async function createRoom() {
    const res = await request('room:create', { name })
    remember(res)
  }

  async function joinRoom() {
    const res = await request('room:join', { code, name })
    if (!res.ok || !res.code || !res.playerId || !res.token) return setToast(res.ok ? 'Could not join.' : res.error ?? 'Could not join.')
    saveSession({ code: res.code, playerId: res.playerId, token: res.token, name })
  }

  async function playOffline() {
    const pond = pondRef.current
    if (!pond) return setToast('The pond is still waking.')
    const res = pond.playVsBots(name)
    remember(res)
  }

  function act(action: { type: string; [key: string]: unknown }) {
    void request('game:action', action).then((res) => {
      if (!res.ok) setToast(res.error ?? 'Illegal action')
    })
  }

  const playing = snap?.status === 'playing' && snap.game
  return (
    <div className="app" onPointerDown={() => unlockAudio()}>
      {toast && <div className="toast">{toast}</div>}
      {mode === 'checking' && (
        <div className="lobby">
          <section className="hero">
            <div className="hero-copy">
              <h1>Quack<span>span</span></h1>
              <p>Looking for a pond server…</p>
            </div>
          </section>
        </div>
      )}
      {mode !== 'checking' && playing && (
        <GameTable
          snap={snap}
          muted={muted}
          onAction={act}
          onHowTo={() => setHowto(true)}
          onMute={() => {
            const next = !muted
            setMuted(next)
            setMutedState(next)
          }}
          onRematch={() => void request('room:rematch', {})}
        />
      )}
      {mode !== 'checking' && !playing && (
        <Lobby
          name={name}
          setName={setName}
          code={code}
          setCode={setCode}
          snap={snap?.status === 'lobby' ? snap : null}
          offline={mode === 'offline'}
          onCreate={() => void createRoom()}
          onJoin={() => void joinRoom()}
          onPlayOffline={() => void playOffline()}
          onReady={() => {
            const mine = snap?.seats.find((seat) => seat.isYou)
            void request('room:ready', { ready: !mine?.ready })
          }}
          onAddBot={() => void request('room:add_bot', {})}
          onFill={() => void request('room:fill_and_start', {})}
          onStart={() => void request('room:start', {})}
          onCommander={(id) => void request('room:commander', { id })}
          onHowTo={() => setHowto(true)}
        />
      )}
      {howto && <HowToPlay onClose={() => setHowto(false)} />}
    </div>
  )
}

function emitOnline(socket: Socket, event: string, payload: unknown): Promise<Ack> {
  return new Promise((resolve) => {
    const send = () => socket.emit(event, payload, (res: OfflineAck) => resolve(res ?? { ok: false, error: 'No reply' }))
    if (socket.connected) send()
    else socket.once('connect', send)
  })
}
