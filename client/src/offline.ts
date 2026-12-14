import { chooseBotAction } from '@shared/ai'
import { getCommander, pickFreshCommander } from '@shared/commanders'
import { applyAction, createGame, project } from '@shared/engine'
import type { Action, ClientSnap, GameEvent, GameState, LobbySeat } from '@shared/types'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const BOT_NAMES = ['Mallard Bot', 'Teal Bot', 'Pintail Bot', 'Scooter Bot']

export type OfflineAck = { ok: true; code?: string; playerId?: string; token?: string } | { ok: false; error?: string }

interface Seat {
  playerId: string
  token: string
  name: string
  isBot: boolean
  ready: boolean
  connected: boolean
  lastEmoteAt: number
  commanderId: string
}

interface Room {
  code: string
  hostId: string
  seats: (Seat | null)[]
  status: 'lobby' | 'playing'
  game: GameState | null
  rev: number
  botSteps: number
  botActorId: string | null
}

function token(length = 24): string {
  let out = ''
  for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return out
}

function sanitizeName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim().slice(0, 18) : ''
  return name || 'Duck'
}

function asAction(raw: unknown, playerId: string): Action | null {
  if (!raw || typeof raw !== 'object') return null
  const body = raw as Record<string, unknown>
  if (body.type === 'advance') return { type: 'advance', playerId }
  if (body.type === 'emote') return { type: 'emote', playerId, emote: 'quack' }
  if (body.type === 'play' && typeof body.uid === 'string') {
    return {
      type: 'play',
      playerId,
      uid: body.uid,
      x: typeof body.x === 'number' ? body.x : undefined,
      y: typeof body.y === 'number' ? body.y : undefined,
      targetId: typeof body.targetId === 'string' ? body.targetId : undefined,
    }
  }
  if (body.type === 'fuse' && typeof body.uidA === 'string' && typeof body.uidB === 'string') {
    return { type: 'fuse', playerId, uidA: body.uidA, uidB: body.uidB }
  }
  if (body.type === 'strike' && typeof body.enemyUid === 'string' && typeof body.amount === 'number') {
    return { type: 'strike', playerId, enemyUid: body.enemyUid, amount: body.amount }
  }
  if (body.type === 'buy' && typeof body.marketIndex === 'number') {
    return { type: 'buy', playerId, marketIndex: body.marketIndex }
  }
  return null
}

export interface OfflinePond {
  subscribe(listener: (snap: ClientSnap) => void): () => void
  handle(event: string, payload: unknown): OfflineAck
  playVsBots(name: string): OfflineAck
  dispose(): void
}

export function createOfflinePond(opts?: { botDelayMs?: number }): OfflinePond {
  const botDelay = opts?.botDelayMs ?? 650
  let room: Room | null = null
  let viewerId = ''
  let botTimer: ReturnType<typeof setTimeout> | null = null
  const listeners = new Set<(snap: ClientSnap) => void>()

  function buildSnap(current: Room, events: GameEvent[]): ClientSnap {
    const yourSeat = current.seats.findIndex((seat) => seat?.playerId === viewerId)
    const seats: LobbySeat[] = current.seats.map((seat, index) => ({
      seat: index,
      playerId: seat?.playerId ?? null,
      name: seat?.name ?? null,
      isBot: seat?.isBot ?? false,
      ready: seat?.ready ?? false,
      connected: seat?.connected ?? false,
      isYou: seat?.playerId === viewerId,
      commanderId: seat?.commanderId ?? null,
    }))
    const game = current.game ? projectConnected(current) : null
    return {
      rev: current.rev,
      code: current.code,
      status: current.status,
      youId: viewerId,
      yourSeat,
      hostId: current.hostId,
      seats,
      game,
      events,
    }
  }

  function projectConnected(current: Room): ClientSnap['game'] {
    if (!current.game) return null
    const game = project(current.game, viewerId)
    for (const player of game.players) {
      const seat = current.seats.find((candidate) => candidate?.playerId === player.id)
      player.connected = seat?.connected ?? false
    }
    game.you.connected = current.seats.find((seat) => seat?.playerId === viewerId)?.connected ?? false
    return game
  }

  function publish(events: GameEvent[]) {
    if (!room || !viewerId) return
    const snap = buildSnap(room, events)
    for (const listener of listeners) listener(snap)
  }

  function broadcast(events: GameEvent[]) {
    if (!room) return
    room.rev += 1
    publish(events)
  }

  function clearBot() {
    if (botTimer) {
      clearTimeout(botTimer)
      botTimer = null
    }
  }

  function scheduleBot() {
    clearBot()
    if (!room || room.status !== 'playing' || !room.game || room.game.phase === 'gameover') return
    const actor = room.game.players[room.game.turnSeat]
    if (!actor?.isBot) {
      room.botSteps = 0
      room.botActorId = null
      return
    }
    if (room.botActorId !== actor.id) {
      room.botActorId = actor.id
      room.botSteps = 0
    }
    const actorId = actor.id
    botTimer = setTimeout(() => {
      botTimer = null
      stepBot(actorId)
    }, botDelay)
  }

  function stepBot(playerId: string) {
    if (!room?.game || room.status !== 'playing' || room.game.phase === 'gameover') return
    const actor = room.game.players[room.game.turnSeat]
    if (!actor || actor.id !== playerId || !actor.isBot) return
    room.botSteps += 1
    const forced = room.botSteps > 48
    const action = forced ? ({ type: 'advance', playerId } as const) : chooseBotAction(room.game, playerId)
    let result = applyAction(room.game, action)
    if (!result.ok) result = applyAction(room.game, { type: 'advance', playerId })
    if (!result.ok) return
    room.game = result.state
    broadcast(result.events)
    scheduleBot()
  }

  function addBot(current: Room): Seat | null {
    const index = current.seats.findIndex((seat) => seat === null)
    if (index < 0) return null
    const used = new Set(current.seats.map((seat) => seat?.name))
    const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Bot Duck ${index + 1}`
    const seat: Seat = {
      playerId: `bot-${token(8)}`,
      token: token(12),
      name,
      isBot: true,
      ready: true,
      connected: true,
      lastEmoteAt: 0,
      commanderId: pickFreshCommander(current.seats.map((seat) => seat?.commanderId)),
    }
    current.seats[index] = seat
    return seat
  }

  function startGame(current: Room): string | null {
    if (current.status !== 'lobby') return 'The pond is already in play'
    const seated = current.seats.filter((seat): seat is Seat => seat !== null)
    if (seated.length !== 4) return 'Four hunters are needed'
    if (seated.some((seat) => !seat.ready)) return 'Every hunter must be ready'
    current.game = createGame(
      seated.map((seat) => ({ id: seat.playerId, name: seat.name, isBot: seat.isBot, commanderId: seat.commanderId })),
      (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 || 1,
    )
    current.status = 'playing'
    return null
  }

  function human(): { room: Room; seat: Seat } | null {
    if (!room) return null
    const seat = room.seats.find((candidate) => candidate?.playerId === viewerId)
    if (!seat) return null
    return { room, seat }
  }

  function create(name: string): OfflineAck {
    if (room?.status === 'playing') return { ok: false, error: 'The pond is already in play.' }
    const seat: Seat = {
      playerId: `p-${token(8)}`,
      token: token(),
      name: sanitizeName(name),
      isBot: false,
      ready: false,
      connected: true,
      lastEmoteAt: 0,
      commanderId: pickFreshCommander([]),
    }
    room = {
      code: token(5),
      hostId: seat.playerId,
      seats: [seat, null, null, null],
      status: 'lobby',
      game: null,
      rev: 0,
      botSteps: 0,
      botActorId: null,
    }
    viewerId = seat.playerId
    broadcast([])
    return { ok: true, code: room.code, playerId: seat.playerId, token: seat.token }
  }

  function playVsBots(name: string): OfflineAck {
    const created = room?.status === 'lobby' && viewerId ? { ok: true as const, code: room.code, playerId: viewerId, token: human()?.seat.token } : create(name)
    if (!created.ok || !room) return created.ok ? { ok: false, error: 'Could not open the pond.' } : created
    const named = human()
    if (named) named.seat.name = sanitizeName(name)
    while (room.seats.some((seat) => seat === null)) {
      if (!addBot(room)) break
    }
    for (const seat of room.seats) if (seat) seat.ready = true
    const error = startGame(room)
    if (error) return { ok: false, error }
    broadcast([])
    scheduleBot()
    return { ok: true, code: room.code, playerId: viewerId, token: human()?.seat.token }
  }

  function handle(event: string, payload: unknown): OfflineAck {
    if (event === 'room:create') {
      const name = payload && typeof payload === 'object' && 'name' in payload ? (payload as { name?: string }).name : ''
      return create(name ?? '')
    }
    if (event === 'room:join') return { ok: false, error: 'Offline play stays in this browser. Add ?server= to join a hosted pond.' }
    if (event === 'room:reconnect') {
      const body = (payload ?? {}) as { code?: string; playerId?: string; token?: string }
      const found = human()
      if (!room || !found || room.code !== (body.code ?? '').toUpperCase() || found.seat.playerId !== body.playerId || found.seat.token !== body.token) {
        return { ok: false, error: 'That pond has dried up.' }
      }
      broadcast([])
      return { ok: true, code: room.code, playerId: found.seat.playerId, token: found.seat.token }
    }
    const found = human()
    if (!found) return { ok: false, error: 'Open a pond first.' }
    if (event === 'room:commander') {
      if (found.room.status !== 'lobby') return { ok: false, error: 'You cannot change commanders now.' }
      const id = payload && typeof payload === 'object' && 'id' in payload ? String((payload as { id?: string }).id ?? '') : ''
      const commander = getCommander(id)
      if (commander.id !== id) return { ok: false, error: 'That commander is not on the pond.' }
      found.seat.commanderId = commander.id
      broadcast([])
      return { ok: true }
    }
    if (event === 'room:ready') {
      if (found.room.status !== 'lobby') return { ok: false, error: 'You cannot ready just now.' }
      const ready = !(payload && typeof payload === 'object' && 'ready' in payload) || (payload as { ready?: boolean }).ready !== false
      found.seat.ready = ready
      broadcast([])
      return { ok: true }
    }
    if (event === 'room:add_bot') {
      if (found.seat.playerId !== found.room.hostId || found.room.status !== 'lobby') return { ok: false, error: 'Only the host can invite a bot.' }
      if (!addBot(found.room)) return { ok: false, error: 'Every seat is taken.' }
      broadcast([])
      return { ok: true }
    }
    if (event === 'room:start' || event === 'room:fill_and_start') {
      if (found.seat.playerId !== found.room.hostId) return { ok: false, error: 'Only the host can start.' }
      if (found.room.status !== 'lobby') return { ok: false, error: 'The pond is already in play.' }
      if (event === 'room:fill_and_start') {
        while (found.room.seats.some((seat) => seat === null)) {
          if (!addBot(found.room)) break
        }
        for (const seat of found.room.seats) if (seat) seat.ready = true
      }
      const error = startGame(found.room)
      if (error) return { ok: false, error }
      broadcast([])
      scheduleBot()
      return { ok: true }
    }
    if (event === 'room:rematch') {
      if (found.seat.playerId !== found.room.hostId) return { ok: false, error: 'Only the host can reset the pond.' }
      clearBot()
      found.room.status = 'lobby'
      found.room.game = null
      found.room.botSteps = 0
      found.room.botActorId = null
      for (const seat of found.room.seats) {
        if (seat && !seat.isBot) seat.ready = false
      }
      broadcast([])
      return { ok: true }
    }
    if (event === 'game:action') {
      if (!found.room.game || found.room.status !== 'playing') return { ok: false, error: 'The pond is not in play.' }
      const action = asAction(payload, found.seat.playerId)
      if (!action) return { ok: false, error: 'That action does not make sense.' }
      if (action.type === 'emote') {
        const now = Date.now()
        if (now - found.seat.lastEmoteAt < 800) return { ok: false, error: 'Easy, duck.' }
        found.seat.lastEmoteAt = now
      }
      let result
      try {
        result = applyAction(found.room.game, action)
      } catch {
        return { ok: false, error: 'The pond hiccuped.' }
      }
      if (!result.ok) return { ok: false, error: result.error ?? 'Illegal action' }
      found.room.game = result.state
      broadcast(result.events)
      scheduleBot()
      return { ok: true }
    }
    return { ok: false, error: 'The pond refused.' }
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      if (room && viewerId) listener(buildSnap(room, []))
      return () => listeners.delete(listener)
    },
    handle,
    playVsBots,
    dispose() {
      clearBot()
      listeners.clear()
      room = null
      viewerId = ''
    },
  }
}
