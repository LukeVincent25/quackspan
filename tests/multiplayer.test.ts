import { afterEach, describe, expect, it } from 'vitest'
import { io as ioClient, type Socket } from 'socket.io-client'
import { createGameServer, type GameServer } from '../server/src/server.ts'
import type { ClientSnap } from '../shared/types.ts'

let server: GameServer | null = null
const sockets: Socket[] = []

afterEach(async () => {
  for (const socket of sockets) socket.close()
  sockets.length = 0
  if (server) await server.close()
  server = null
})

function connect(port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(`http://127.0.0.1:${port}`, { transports: ['websocket'] })
    sockets.push(socket)
    socket.on('connect', () => resolve(socket))
    socket.on('connect_error', reject)
  })
}

function emit<T>(socket: Socket, event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve) => socket.emit(event, payload ?? {}, resolve))
}

function nextSnap(socket: Socket, pred: (snap: ClientSnap) => boolean): Promise<ClientSnap> {
  return new Promise((resolve) => {
    const onState = (snap: ClientSnap) => {
      if (!pred(snap)) return
      socket.off('room:state', onState)
      resolve(snap)
    }
    socket.on('room:state', onState)
  })
}

describe('four-player pond', () => {
  it('runs a room, hides hands, chips for no gold, then pays the killing blow', async () => {
    server = createGameServer({ botDelayMs: 50 })
    const port = await server.listen(0)
    const [a, b, c, d] = await Promise.all([connect(port), connect(port), connect(port), connect(port)])
    const created = await emit<{ ok: boolean; code: string; playerId: string; token: string }>(a, 'room:create', { name: 'Ada' })
    expect(created.ok).toBe(true)
    expect(created.code).toMatch(/^[A-Z0-9]{5}$/)
    await emit(b, 'room:join', { code: created.code, name: 'Bea' })
    await emit(c, 'room:join', { code: created.code, name: 'Cy' })
    await emit(d, 'room:join', { code: created.code, name: 'Dee' })
    await emit(a, 'room:ready', { ready: true })
    await emit(b, 'room:ready', { ready: true })
    await emit(c, 'room:ready', { ready: true })
    const started = nextSnap(a, (snap) => snap.status === 'playing')
    await emit(d, 'room:ready', { ready: true })
    await emit(a, 'room:start', {})
    const opening = await started
    expect(opening.game?.players).toHaveLength(4)
    expect(opening.game?.phase).toBe('play')
    expect(opening.game?.activePlayerId).toBe(created.playerId)
    const hidden = opening.game!.players.find((player) => player.id !== created.playerId)!
    expect('hand' in hidden).toBe(false)

    const poach = await emit<{ ok: boolean; error?: string }>(b, 'game:action', {
      type: 'play',
      uid: opening.game!.you.hand[0]!.uid,
    })
    expect(poach.ok).toBe(false)

    let latest = opening
    for (const card of [...opening.game!.you.hand]) {
      const wait = nextSnap(a, (snap) => !snap.game?.you.hand.some((item) => item.uid === card.uid))
      const played = await emit<{ ok: boolean }>(a, 'game:action', { type: 'play', uid: card.uid, x: 0.5, y: 0.7 })
      expect(played.ok).toBe(true)
      latest = await wait
    }
    expect(latest.events.some((event) => event.type === 'ripple')).toBe(true)
    const hunting = nextSnap(a, (snap) => snap.game?.phase === 'attack')
    await emit(a, 'game:action', { type: 'advance' })
    latest = await hunting
    const enemy = latest.game!.enemies[0]!
    const hpBefore = enemy.hp
    const chipped = nextSnap(a, (snap) => snap.game!.enemies.some((slot) => slot.uid === enemy.uid && slot.hp < hpBefore))
    const nip = await emit<{ ok: boolean }>(a, 'game:action', { type: 'strike', enemyUid: enemy.uid, amount: 1 })
    expect(nip.ok).toBe(true)
    latest = await chipped
    expect(latest.game!.you.gold).toBe(0)
    const wounded = latest.game!.enemies.find((slot) => slot.uid === enemy.uid)!
    expect(wounded.wounded).toBe(true)
    expect(wounded.hp).toBeGreaterThan(0)

    const killed = nextSnap(a, (snap) => snap.game!.you.gold > 0)
    await emit(a, 'game:action', {
      type: 'strike',
      enemyUid: enemy.uid,
      amount: latest.game!.you.attackRemaining,
    })
    latest = await killed
    expect(latest.game!.you.gold).toBeGreaterThanOrEqual(wounded.bounty)

    const buying = nextSnap(a, (snap) => snap.game?.phase === 'buy')
    await emit(a, 'game:action', { type: 'advance' })
    latest = await buying
    const affordable = latest.game!.market.findIndex((card) => {
      const cost = Number(card.cardId && latest.game!.you.gold >= 0)
      return cost >= 0
    })
    const marketCard = latest.game!.market
      .map((card, index) => ({ card, index }))
      .find(({ index }) => index >= 0)!
    const costs = latest.game!.market.map((card) => card.cardId)
    void costs
    const goldBefore = latest.game!.you.gold
    const choice = latest.game!.market.findIndex((_, index) => index >= 0)
    const { getCard } = await import('../shared/cards.ts')
    const buyIndex = latest.game!.market.findIndex((card) => getCard(card.cardId).cost <= goldBefore)
    expect(buyIndex).toBeGreaterThanOrEqual(0)
    const bought = nextSnap(a, (snap) => snap.game!.you.gold < goldBefore)
    const receipt = await emit<{ ok: boolean; error?: string }>(a, 'game:action', { type: 'buy', marketIndex: buyIndex })
    expect(receipt.ok, receipt.error).toBe(true)
    latest = await bought
    expect(latest.game!.you.gold).toBeLessThan(goldBefore)

    a.close()
    const again = await connect(port)
    const restored = nextSnap(again, (snap) => snap.status === 'playing' && snap.youId === created.playerId)
    const rejoined = await emit<{ ok: boolean }>(again, 'room:reconnect', {
      code: created.code,
      playerId: created.playerId,
      token: created.token,
    })
    expect(rejoined.ok).toBe(true)
    const back = await restored
    expect(back.game?.you.gold).toBe(latest.game!.you.gold)
    void affordable
    void marketCard
    void choice
  })

  it('fills empty seats with bots and starts a four-player match', async () => {
    server = createGameServer({ botDelayMs: 30 })
    const port = await server.listen(0)
    const host = await connect(port)
    const created = await emit<{ ok: boolean; code: string }>(host, 'room:create', { name: 'Solo' })
    const playing = nextSnap(host, (snap) => snap.status === 'playing')
    const started = await emit<{ ok: boolean; error?: string }>(host, 'room:fill_and_start', {})
    expect(started.ok, started.error).toBe(true)
    const snap = await playing
    expect(snap.game?.players.filter((player) => player.isBot)).toHaveLength(3)
    expect(snap.code).toBe(created.code)
  })
})
