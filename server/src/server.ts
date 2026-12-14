import cors from 'cors'
import express from 'express'
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { Server } from 'socket.io'
import { chooseBotAction } from '../../shared/ai.ts'
import { getCommander, pickFreshCommander } from '../../shared/commanders.ts'
import { applyAction, createGame, dealShowcase, project } from '../../shared/engine.ts'
import type { Action, ClientSnap, GameEvent, GameState, LobbySeat } from '../../shared/types.ts'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const BOT_NAMES = ['Mallard Bot', 'Teal Bot', 'Pintail Bot', 'Scooter Bot']

interface Seat {
  playerId: string
  token: string
  name: string
  isBot: boolean
  ready: boolean
  connected: boolean
  socketId: string | null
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
  botTimer: ReturnType<typeof setTimeout> | null
  botSteps: number
  botActorId: string | null
  lastEvents: GameEvent[]
}

export interface GameServer {
  httpServer: ReturnType<typeof createServer>
  listen: (port: number) => Promise<number>
  close: () => Promise<void>
}

function token(length = 24): string {
  let out = ''
  for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return out
}

function roomCode(): string {
  return token(5)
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

export function createGameServer(opts?: { botDelayMs?: number; showcase?: boolean }): GameServer {
  const botDelay = opts?.botDelayMs ?? Number(process.env.BOT_DELAY_MS ?? 650)
  const app = express()
  app.use(cors())
  app.get('/health', (_req, res) => {
    res.json({ ok: true, game: 'quackspan' })
  })

  const dist = path.resolve(process.cwd(), 'client/dist')
  if (fs.existsSync(dist)) {
    app.use(express.static(dist))
    app.get('*', (req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/socket.io') || req.path.startsWith('/health')) return next()
      res.sendFile(path.join(dist, 'index.html'))
    })
  }

  const httpServer = createServer(app)
  const io = new Server(httpServer, { cors: { origin: '*' } })
  const rooms = new Map<string, Room>()

  function freshRoom(): Room {
    let code = roomCode()
    while (rooms.has(code)) code = roomCode()
    const room: Room = {
      code,
      hostId: '',
      seats: [null, null, null, null],
      status: 'lobby',
      game: null,
      rev: 0,
      botTimer: null,
      botSteps: 0,
      botActorId: null,
      lastEvents: [],
    }
    rooms.set(code, room)
    return room
  }

  function seatBySocket(socketId: string): { room: Room; seat: Seat } | null {
    for (const room of rooms.values()) {
      for (const seat of room.seats) {
        if (seat && seat.socketId === socketId) return { room, seat }
      }
    }
    return null
  }

  function buildSnap(room: Room, viewerId: string, events: GameEvent[]): ClientSnap {
    const yourSeat = room.seats.findIndex((seat) => seat?.playerId === viewerId)
    const seats: LobbySeat[] = room.seats.map((seat, index) => ({
      seat: index,
      playerId: seat?.playerId ?? null,
      name: seat?.name ?? null,
      isBot: seat?.isBot ?? false,
      ready: seat?.ready ?? false,
      connected: seat?.connected ?? false,
      isYou: seat?.playerId === viewerId,
      commanderId: seat?.commanderId ?? null,
    }))
    let game = null
    if (room.game) {
      game = project(room.game, viewerId)
      for (const player of game.players) {
        const seat = room.seats.find((candidate) => candidate?.playerId === player.id)
        player.connected = seat?.connected ?? false
      }
      game.you.connected = room.seats.find((seat) => seat?.playerId === viewerId)?.connected ?? false
    }
    return {
      rev: room.rev,
      code: room.code,
      status: room.status,
      youId: viewerId,
      yourSeat,
      hostId: room.hostId,
      seats,
      game,
      events,
    }
  }

  function send(room: Room, playerId: string, events: GameEvent[]) {
    const seat = room.seats.find((candidate) => candidate?.playerId === playerId)
    if (!seat?.socketId) return
    io.to(seat.socketId).emit('room:state', buildSnap(room, playerId, events))
  }

  function broadcast(room: Room, events: GameEvent[]) {
    room.rev += 1
    for (const seat of room.seats) {
      if (!seat || seat.isBot || !seat.socketId) continue
      send(room, seat.playerId, events)
    }
  }

  function clearBot(room: Room) {
    if (room.botTimer) {
      clearTimeout(room.botTimer)
      room.botTimer = null
    }
  }

  function scheduleBot(room: Room) {
    clearBot(room)
    if (room.status !== 'playing' || !room.game || room.game.phase === 'gameover') return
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
    room.botTimer = setTimeout(() => {
      room.botTimer = null
      stepBot(room, actor.id)
    }, botDelay)
  }

  function stepBot(room: Room, playerId: string) {
    if (!room.game || room.status !== 'playing' || room.game.phase === 'gameover') return
    const actor = room.game.players[room.game.turnSeat]
    if (!actor || actor.id !== playerId || !actor.isBot) return
    room.botSteps += 1
    const forced = room.botSteps > 48
    const action = forced ? ({ type: 'advance', playerId } as const) : chooseBotAction(room.game, playerId)
    let result = applyAction(room.game, action)
    if (!result.ok) result = applyAction(room.game, { type: 'advance', playerId })
    if (!result.ok) return
    room.game = result.state
    room.lastEvents = result.events
    broadcast(room, result.events)
    scheduleBot(room)
  }

  function addBot(room: Room): Seat | null {
    const index = room.seats.findIndex((seat) => seat === null)
    if (index < 0) return null
    const used = new Set(room.seats.map((seat) => seat?.name))
    const name = BOT_NAMES.find((candidate) => !used.has(candidate)) ?? `Bot Duck ${index + 1}`
    const seat: Seat = {
      playerId: `bot-${token(8)}`,
      token: token(12),
      name,
      isBot: true,
      ready: true,
      connected: true,
      socketId: null,
      lastEmoteAt: 0,
      commanderId: pickFreshCommander(room.seats.map((seat) => seat?.commanderId)),
    }
    room.seats[index] = seat
    return seat
  }

  function startGame(room: Room): string | null {
    if (room.status !== 'lobby') return 'The pond is already in play'
    const seated = room.seats.filter((seat): seat is Seat => seat !== null)
    if (seated.length !== 4) return 'Four hunters are needed'
    if (seated.some((seat) => !seat.ready)) return 'Every hunter must be ready'
    room.game = createGame(
      seated.map((seat) => ({ id: seat.playerId, name: seat.name, isBot: seat.isBot, commanderId: seat.commanderId })),
      (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 || 1,
    )
    if (opts?.showcase) dealShowcase(room.game)
    room.status = 'playing'
    room.lastEvents = []
    return null
  }

  function remember(socketId: string, room: Room, seat: Seat) {
    seat.socketId = socketId
    seat.connected = true
    const sock = io.sockets.sockets.get(socketId)
    if (sock) {
      sock.data.roomCode = room.code
      sock.data.playerId = seat.playerId
      void sock.join(room.code)
    }
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (payload: { name?: string } | undefined, ack?: (res: unknown) => void) => {
      const room = freshRoom()
      const seat: Seat = {
        playerId: `p-${token(8)}`,
        token: token(),
        name: sanitizeName(payload?.name),
        isBot: false,
        ready: false,
        connected: true,
        socketId: socket.id,
        lastEmoteAt: 0,
        commanderId: pickFreshCommander([]),
      }
      room.seats[0] = seat
      room.hostId = seat.playerId
      remember(socket.id, room, seat)
      ack?.({ ok: true, code: room.code, playerId: seat.playerId, token: seat.token })
      broadcast(room, [])
    })

    socket.on('room:join', (payload: { code?: string; name?: string } | undefined, ack?: (res: unknown) => void) => {
      const code = (payload?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
      const room = rooms.get(code)
      if (!room) return ack?.({ ok: false, error: 'No pond uses that code.' })
      if (room.status !== 'lobby') return ack?.({ ok: false, error: 'That pond has already started.' })
      const index = room.seats.findIndex((seat) => seat === null)
      if (index < 0) return ack?.({ ok: false, error: 'That pond is full.' })
      const seat: Seat = {
        playerId: `p-${token(8)}`,
        token: token(),
        name: sanitizeName(payload?.name),
        isBot: false,
        ready: false,
        connected: true,
        socketId: socket.id,
        lastEmoteAt: 0,
        commanderId: pickFreshCommander(room.seats.map((candidate) => candidate?.commanderId)),
      }
      room.seats[index] = seat
      remember(socket.id, room, seat)
      ack?.({ ok: true, code: room.code, playerId: seat.playerId, token: seat.token })
      broadcast(room, [])
    })

    socket.on(
      'room:reconnect',
      (payload: { code?: string; playerId?: string; token?: string } | undefined, ack?: (res: unknown) => void) => {
        const room = rooms.get((payload?.code ?? '').toUpperCase())
        if (!room) return ack?.({ ok: false, error: 'That pond has dried up.' })
        const seat = room.seats.find(
          (candidate): candidate is Seat =>
            !!candidate && candidate.playerId === payload?.playerId && candidate.token === payload?.token,
        )
        if (!seat) return ack?.({ ok: false, error: 'Your seat drifted off.' })
        remember(socket.id, room, seat)
        ack?.({ ok: true, code: room.code, playerId: seat.playerId, token: seat.token })
        broadcast(room, [])
      },
    )

    socket.on('room:commander', (payload: { id?: string } | undefined, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.room.status !== 'lobby' || found.seat.isBot) return ack?.({ ok: false, error: 'You cannot change commanders now.' })
      const commander = getCommander(payload?.id)
      if (commander.id !== payload?.id) return ack?.({ ok: false, error: 'That commander is not on the pond.' })
      found.seat.commanderId = commander.id
      ack?.({ ok: true })
      broadcast(found.room, [])
    })

    socket.on('room:ready', (payload: { ready?: boolean } | undefined, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.room.status !== 'lobby' || found.seat.isBot) return ack?.({ ok: false, error: 'You cannot ready just now.' })
      found.seat.ready = payload?.ready !== false
      ack?.({ ok: true })
      broadcast(found.room, [])
    })

    socket.on('room:add_bot', (_payload: unknown, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.seat.playerId !== found.room.hostId || found.room.status !== 'lobby') {
        return ack?.({ ok: false, error: 'Only the host can invite a bot.' })
      }
      if (!addBot(found.room)) return ack?.({ ok: false, error: 'Every seat is taken.' })
      ack?.({ ok: true })
      broadcast(found.room, [])
    })

    socket.on('room:remove_bot', (payload: { seat?: number } | undefined, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.seat.playerId !== found.room.hostId || found.room.status !== 'lobby') {
        return ack?.({ ok: false, error: 'Only the host can dismiss a bot.' })
      }
      const seat = found.room.seats[payload?.seat ?? -1]
      if (!seat?.isBot) return ack?.({ ok: false, error: 'That seat is not a bot.' })
      found.room.seats[payload!.seat!] = null
      ack?.({ ok: true })
      broadcast(found.room, [])
    })

    socket.on('room:start', (_payload: unknown, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.seat.playerId !== found.room.hostId) return ack?.({ ok: false, error: 'Only the host can start.' })
      const error = startGame(found.room)
      if (error) return ack?.({ ok: false, error })
      ack?.({ ok: true })
      broadcast(found.room, [])
      scheduleBot(found.room)
    })

    socket.on('room:fill_and_start', (_payload: unknown, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.seat.playerId !== found.room.hostId) return ack?.({ ok: false, error: 'Only the host can start.' })
      if (found.room.status !== 'lobby') return ack?.({ ok: false, error: 'The pond is already in play.' })
      while (found.room.seats.some((seat) => seat === null)) {
        if (!addBot(found.room)) break
      }
      for (const seat of found.room.seats) if (seat) seat.ready = true
      const error = startGame(found.room)
      if (error) return ack?.({ ok: false, error })
      ack?.({ ok: true })
      broadcast(found.room, [])
      scheduleBot(found.room)
    })

    socket.on('room:rematch', (_payload: unknown, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || found.seat.playerId !== found.room.hostId) return ack?.({ ok: false, error: 'Only the host can reset the pond.' })
      clearBot(found.room)
      found.room.status = 'lobby'
      found.room.game = null
      found.room.lastEvents = []
      for (const seat of found.room.seats) {
        if (seat && !seat.isBot) seat.ready = false
      }
      ack?.({ ok: true })
      broadcast(found.room, [])
    })

    socket.on('game:action', (payload: unknown, ack?: (res: unknown) => void) => {
      const found = seatBySocket(socket.id)
      if (!found || !found.room.game || found.room.status !== 'playing') {
        return ack?.({ ok: false, error: 'The pond is not in play.' })
      }
      const action = asAction(payload, found.seat.playerId)
      if (!action) return ack?.({ ok: false, error: 'That action does not make sense.' })
      if (action.type === 'emote') {
        const now = Date.now()
        if (now - found.seat.lastEmoteAt < 800) return ack?.({ ok: false, error: 'Easy, duck.' })
        found.seat.lastEmoteAt = now
      }
      let result
      try {
        result = applyAction(found.room.game, action)
      } catch (error) {
        console.error(error)
        return ack?.({ ok: false, error: 'The pond hiccuped.' })
      }
      if (!result.ok) return ack?.({ ok: false, error: result.error ?? 'Illegal action' })
      found.room.game = result.state
      found.room.lastEvents = result.events
      ack?.({ ok: true })
      broadcast(found.room, result.events)
      scheduleBot(found.room)
    })

    socket.on('disconnect', () => {
      const found = seatBySocket(socket.id)
      if (!found) return
      if (found.seat.socketId !== socket.id) return
      found.seat.connected = false
      found.seat.socketId = null
      if (found.room.status === 'lobby' && found.room.hostId === found.seat.playerId) {
        const next = found.room.seats.find((seat) => seat && !seat.isBot && seat.connected && seat.playerId !== found.seat.playerId)
        if (next) found.room.hostId = next.playerId
      }
      broadcast(found.room, [])
    })
  })

  return {
    httpServer,
    async listen(port: number) {
      await new Promise<void>((resolve) => httpServer.listen(port, '0.0.0.0', () => resolve()))
      const address = httpServer.address()
      return typeof address === 'object' && address ? address.port : port
    },
    async close() {
      for (const room of rooms.values()) clearBot(room)
      rooms.clear()
      await new Promise<void>((resolve) => io.close(() => resolve()))
      await new Promise<void>((resolve) => httpServer.close(() => resolve()))
    },
  }
}
