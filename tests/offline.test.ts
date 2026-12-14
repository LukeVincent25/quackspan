import type { ClientSnap } from '@shared/types'
import { describe, expect, it } from 'vitest'
import { createOfflinePond } from '../client/src/offline'

describe('offline pond', () => {
  it('starts one hunter against three duck bots with a full table', () => {
    const pond = createOfflinePond({ botDelayMs: 60_000 })
    const snaps: ClientSnap[] = []
    pond.subscribe((snap) => snaps.push(snap))
    const opened = pond.playVsBots('Hen')
    expect(opened.ok).toBe(true)
    const snap = snaps.at(-1)
    expect(snap?.status).toBe('playing')
    expect(snap?.seats.filter((seat) => seat.isBot)).toHaveLength(3)
    expect(snap?.seats.filter((seat) => seat.isYou)).toHaveLength(1)
    expect(snap?.game?.players).toHaveLength(4)
    expect(snap?.game?.you.hand.length).toBeGreaterThanOrEqual(5)
    expect(snap?.game?.market.length).toBeGreaterThan(0)
    expect(snap?.game?.enemies.length).toBeGreaterThan(0)
    expect(snap?.game?.you.commanderId).toBeTruthy()
    const refused = pond.handle('game:action', { type: 'buy', marketIndex: 99 })
    expect(refused.ok).toBe(false)
    pond.dispose()
  })

  it('lets the hunter pick a commander before filling the pond', () => {
    const pond = createOfflinePond({ botDelayMs: 60_000 })
    const created = pond.handle('room:create', { name: 'Hen' })
    expect(created.ok).toBe(true)
    const picked = pond.handle('room:commander', { id: 'goldbeak' })
    expect(picked.ok).toBe(true)
    const started = pond.handle('room:fill_and_start', {})
    expect(started.ok).toBe(true)
    let commander = ''
    pond.subscribe((snap) => {
      commander = snap.game?.you.commanderId ?? snap.seats.find((seat) => seat.isYou)?.commanderId ?? ''
    })
    expect(commander).toBe('goldbeak')
    pond.dispose()
  })
})
