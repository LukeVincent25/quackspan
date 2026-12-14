import { describe, expect, it } from 'vitest'
import { chooseBotAction } from '../shared/ai.ts'
import { CARD_LIST, getCard } from '../shared/cards.ts'
import { applyAction, attackRemaining, createGame, dealShowcase, defenseRemaining, makeInstance } from '../shared/engine.ts'
import { legalFusions } from '../shared/fusion.ts'
import { MYTHIC_LIST, SOGGY_BREADCRUMB, fusionByHabitats } from '../shared/mythic.ts'
import { flockWideSynergy, habitatCounts } from '../shared/synergy.ts'
import type { GameState, Habitat } from '../shared/types.ts'

const specs = [
  { id: 'p0', name: 'Ada', isBot: false },
  { id: 'p1', name: 'Bea', isBot: false },
  { id: 'p2', name: 'Cy', isBot: true },
  { id: 'p3', name: 'Dee', isBot: true },
]

function fresh(seed = 3) {
  return createGame(specs, seed)
}

function play(state: GameState, cardId: string, targetId?: string) {
  const you = state.players[0]!
  const card = makeInstance(state, cardId)
  you.hand.push(card)
  return applyAction(state, { type: 'play', playerId: you.id, uid: card.uid, targetId })
}

describe('mythical ducks', () => {
  it('keeps 12 fusion-only mythics out of the 100-card market', () => {
    expect(MYTHIC_LIST).toHaveLength(12)
    expect(new Set(MYTHIC_LIST.map((card) => card.id)).size).toBe(12)
    expect(CARD_LIST).toHaveLength(100)
    for (const myth of MYTHIC_LIST) {
      expect(myth.mythic).toBe(true)
      expect(CARD_LIST.some((card) => card.id === myth.id)).toBe(false)
      expect(getCard(myth.id).name).toBe(myth.name)
    }
    for (let seed = 1; seed <= 12; seed++) {
      const state = fresh(seed)
      for (const card of [...state.market, ...state.marketDeck]) {
        expect(getCard(card.cardId).mythic).toBeFalsy()
        expect(getCard(card.cardId).token).toBeFalsy()
      }
    }
  })

  it('fuses two matching ducks and rejects a pair with no recipe', () => {
    const state = fresh()
    const you = state.players[0]!
    const peckA = makeInstance(state, 'puddle-peck')
    const peckB = makeInstance(state, 'puddle-peck')
    const sky = makeInstance(state, 'wood-duck')
    const diver = makeInstance(state, 'black-scoter')
    you.flock.push(peckA, peckB, sky, diver)
    const offers = legalFusions(you.flock)
    expect(offers.some((offer) => offer.mythicId === 'the-quacken')).toBe(true)
    expect(fusionByHabitats('sky', 'diver')).toBeNull()
    const bad = applyAction(state, { type: 'fuse', playerId: you.id, uidA: sky.uid, uidB: diver.uid })
    expect(bad.ok).toBe(false)

    const fused = applyAction(state, { type: 'fuse', playerId: you.id, uidA: peckA.uid, uidB: peckB.uid })
    expect(fused.ok, fused.error).toBe(true)
    const next = fused.state.players[0]!
    expect(next.flock.some((card) => card.uid === peckA.uid || card.uid === peckB.uid)).toBe(false)
    const myth = next.flock.find((card) => getCard(card.cardId).mythic)
    expect(myth && getCard(myth.cardId).id).toBe('the-quacken')
    expect(fused.events.some((event) => event.type === 'fuse' && event.cardId === 'the-quacken')).toBe(true)
    expect(fused.state.log.some((line) => line.includes('The Quacken'))).toBe(true)
  })

  it('teaches bots to fuse when a recipe is on the pond', () => {
    const state = fresh()
    const bot = state.players[2]!
    state.turnSeat = 2
    state.phase = 'play'
    const a = makeInstance(state, 'puddle-peck')
    const b = makeInstance(state, 'puddle-peck')
    bot.flock.push(a, b)
    const action = chooseBotAction(state, bot.id)
    expect(action.type).toBe('fuse')
    if (action.type !== 'fuse') return
    const fused = applyAction(state, action)
    expect(fused.ok, fused.error).toBe(true)
    expect(fused.state.players[2]!.flock.some((card) => card.cardId === 'the-quacken')).toBe(true)
  })
})

describe('flock synergies', () => {
  it('chains dabbler attack and diver defense', () => {
    const dabbler = flockWideSynergy({ dabbler: 3, diver: 0, reed: 0, sky: 0, fancy: 0 })
    expect(dabbler.atk).toBe(4)
    const diver = flockWideSynergy({ dabbler: 0, diver: 2, reed: 0, sky: 0, fancy: 0 })
    expect(diver.def).toBe(1)
    const state = fresh()
    const you = state.players[0]!
    you.flock.push(makeInstance(state, 'puddle-peck'), makeInstance(state, 'puddle-peck'), makeInstance(state, 'mallard'))
    expect(habitatCounts(you.flock).dabbler).toBe(3)
    const printed = you.flock.reduce((sum, card) => sum + getCard(card.cardId).attack, 0)
    expect(attackRemaining(state, you)).toBeGreaterThan(printed)
    let chaining = fresh()
    chaining = play(chaining, 'puddle-peck').state
    chaining = play(chaining, 'puddle-peck').state
    const third = play(chaining, 'mallard')
    expect(third.ok, third.error).toBe(true)
    expect(third.events.some((event) => event.type === 'synergy' && /Dabbler/.test(event.text ?? ''))).toBe(true)
  })

  it('mints fancy gold once a second fancy duck lands', () => {
    let state = fresh()
    state = play(state, 'mandarin-duck').state
    const second = play(state, 'pekin')
    expect(second.ok, second.error).toBe(true)
    expect(second.state.players[0]!.gold).toBeGreaterThan(0)
    expect(second.events.some((event) => event.type === 'synergy' && /Fancy/.test(event.text ?? ''))).toBe(true)
  })

  it('spellweaves when two sky ducks are already on the pond', () => {
    const state = fresh()
    const you = state.players[0]!
    you.flock.push(makeInstance(state, 'wood-duck'), makeInstance(state, 'wood-duck'))
    const before = you.hand.length
    const cast = play(state, 'migration-gust')
    expect(cast.ok, cast.error).toBe(true)
    expect(cast.events.some((event) => event.text === 'Sky Spellweave!')).toBe(true)
    expect(cast.state.players[0]!.hand.length).toBeGreaterThan(before)
  })
})

describe('opponent disruption', () => {
  it('pilfers gold, forces a discard, raids a shield, muddies, fogs, and clogs', () => {
    let state = fresh()
    state.players[1]!.gold = 5
    state.players[1]!.hand = [makeInstance(state, 'mallard'), makeInstance(state, 'pekin')]
    const pilfer = play(state, 'bread-bandit')
    expect(pilfer.ok, pilfer.error).toBe(true)
    expect(pilfer.state.players[1]!.gold).toBe(3)
    expect(pilfer.state.players[0]!.gold).toBe(2)

    state = pilfer.state
    const discard = play(state, 'cattail-creep', 'p1')
    expect(discard.ok, discard.error).toBe(true)
    expect(discard.state.players[1]!.hand).toHaveLength(1)
    expect(discard.state.players[1]!.discard).toHaveLength(1)

    state = discard.state
    state.players[2]!.shield = 3
    const raid = play(state, 'black-scoter', 'p2')
    expect(raid.ok, raid.error).toBe(true)
    expect(raid.state.players[2]!.shield).toBe(0)
    expect(raid.events.some((event) => event.type === 'disrupt' && event.targetId === 'p2')).toBe(true)

    state = raid.state
    const muddy = play(state, 'muddy-waters', 'p3')
    expect(muddy.ok, muddy.error).toBe(true)
    expect(muddy.state.players[3]!.nextAtkPenalty).toBe(2)
    const refused = play(muddy.state, 'pond-fog')
    expect(refused.ok).toBe(false)
    expect(refused.error ?? '').toMatch(/rival/i)

    const fog = play(muddy.state, 'pond-fog', 'p1')
    expect(fog.ok, fog.error).toBe(true)
    expect(fog.state.players[1]!.nextBuyTax).toBe(1)

    const clog = play(fog.state, 'rubber-ducky', 'p1')
    expect(clog.ok, clog.error).toBe(true)
    expect(clog.state.players[1]!.discard.some((card) => card.cardId === SOGGY_BREADCRUMB.id)).toBe(true)
  })

  it('applies muddy attack loss on the rival’s next turn and taxes their buy', () => {
    let state = fresh()
    state.players[1]!.gold = 6
    const muddy = play(state, 'muddy-waters', 'p1')
    expect(muddy.ok).toBe(true)
    state = muddy.state
    const advanced = applyAction(state, { type: 'advance', playerId: 'p0' })
    state = applyAction(advanced.state, { type: 'advance', playerId: 'p0' }).state
    state = applyAction(state, { type: 'advance', playerId: 'p0' }).state
    expect(state.turnSeat).toBe(1)
    expect(state.players[1]!.tempAtk).toBe(-2)
    expect(state.players[1]!.nextAtkPenalty).toBe(0)
    const printed = state.players[1]!.flock.reduce((sum, card) => sum + getCard(card.cardId).attack, 0)
    expect(attackRemaining(state, state.players[1]!)).toBe(Math.max(0, printed - 2))

    state = fresh()
    state.players[1]!.gold = 30
    state = play(state, 'pond-fog', 'p1').state
    let guard = state
    guard = applyAction(guard, { type: 'advance', playerId: 'p0' }).state
    guard = applyAction(guard, { type: 'advance', playerId: 'p0' }).state
    guard = applyAction(guard, { type: 'advance', playerId: 'p0' }).state
    expect(guard.players[1]!.nextBuyTax).toBe(1)
    const card = guard.market[0]!
    const cost = getCard(card.cardId).cost
    guard.phase = 'buy'
    guard.players[1]!.buys = 1
    const bought = applyAction(guard, { type: 'buy', playerId: 'p1', marketIndex: 0 })
    expect(bought.ok, bought.error).toBe(true)
    expect(bought.state.players[1]!.gold).toBe(30 - (cost + 1))
  })

  it('still blocks retaliation with diver synergy and keeps defense readable', () => {
    const state = fresh()
    const you = state.players[0]!
    you.flock.push(makeInstance(state, 'canvasback'), makeInstance(state, 'canvasback'))
    const habitat = getCard('canvasback').habitat as Habitat
    expect(habitat).toBe('diver')
    const printed = getCard('canvasback').defense * 2
    expect(defenseRemaining(state, you)).toBeGreaterThan(printed)
  })
})

describe('showcase hand', () => {
  it('deals two dabblers so a fusion is sitting in the opening hand', () => {
    const state = fresh()
    dealShowcase(state)
    const ids = state.players[0]!.hand.map((card) => card.cardId)
    expect(ids.filter((id) => id === 'puddle-peck')).toHaveLength(2)
    expect(ids).toContain('muddy-waters')
  })
})
