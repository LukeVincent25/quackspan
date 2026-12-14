import { describe, expect, it } from 'vitest'
import { chooseBotAction } from '../shared/ai.ts'
import { getCard } from '../shared/cards.ts'
import { getEnemy } from '../shared/enemies.ts'
import {
  HAND_SIZE,
  applyAction,
  attackRemaining,
  createGame,
  makeInstance,
  planDamage,
  project,
} from '../shared/engine.ts'
import type { GameState } from '../shared/types.ts'

const specs = [
  { id: 'p0', name: 'Ada', isBot: false },
  { id: 'p1', name: 'Bea', isBot: false },
  { id: 'p2', name: 'Cy', isBot: true },
  { id: 'p3', name: 'Dee', isBot: true },
]

function fresh(seed = 1) {
  return createGame(specs, seed)
}

function must(state: GameState, action: Parameters<typeof applyAction>[1]) {
  const result = applyAction(state, action)
  expect(result.ok, result.error).toBe(true)
  return result
}

describe('last-hit gold', () => {
  it('pays the full bounty only when the hit kills, never a fraction for chip damage', () => {
    const enemy = {
      uid: 'e',
      defId: 'bullfrog',
      name: 'Bullfrog',
      tier: 1,
      hp: 6,
      maxHp: 6,
      attack: 2,
      bounty: 4,
      vp: 1,
      wounded: false,
      atkPenalty: 0,
      flavor: '',
      body: '#000',
      accent: '#fff',
    }
    const chip = planDamage(
      {
        attackRemaining: 5,
        defenseRemaining: 8,
        guard: 0,
        fog: false,
        dodge: 0,
        ambushWhileFlock: false,
        ambushCharge: false,
        execute: 0,
        opening: 0,
        snipeGold: 3,
        killGold: 1,
        killVp: 0,
        killDraw: 0,
        killHeal: 0,
        mercyDef: 0,
        riposte: 0,
        overkillMargin: 0,
        overkillVp: 0,
        bountyMinTier: 0,
        bountyGold: 0,
        killsThisTurn: 0,
        struckThisTurn: false,
        shield: 14,
        maxShield: 14,
        vp: 0,
        gold: 0,
        dunked: false,
      },
      enemy,
      5,
      'strike',
    )
    expect(chip.killed).toBe(false)
    expect(chip.gold).toBe(0)
    expect(chip.vp).toBe(0)
    expect(chip.remainingHp).toBe(1)
    const kill = planDamage(
      {
        attackRemaining: 5,
        defenseRemaining: 8,
        guard: 0,
        fog: false,
        dodge: 0,
        ambushWhileFlock: false,
        ambushCharge: false,
        execute: 0,
        opening: 0,
        snipeGold: 3,
        killGold: 1,
        killVp: 0,
        killDraw: 0,
        killHeal: 0,
        mercyDef: 0,
        riposte: 0,
        overkillMargin: 0,
        overkillVp: 0,
        bountyMinTier: 0,
        bountyGold: 0,
        killsThisTurn: 0,
        struckThisTurn: false,
        shield: 14,
        maxShield: 14,
        vp: 0,
        gold: 0,
        dunked: false,
      },
      { ...enemy, hp: 1, wounded: true },
      1,
      'strike',
    )
    expect(kill.killed).toBe(true)
    expect(kill.gold).toBe(4 + 1 + 3)
    expect(kill.vp).toBe(1)
  })

  it('persists wounded HP and lets the next hunter steal the full bounty', () => {
    let state = fresh(3)
    const enemy = state.enemies[0]!
    const bounty = getEnemy(enemy.defId).bounty
    enemy.hp = 6
    enemy.wounded = false
    state.phase = 'attack'
    state.players[0]!.flock = [makeInstance(state, 'mallard')]
    state.players[0]!.hand = []
    const chip = must(state, { type: 'strike', playerId: 'p0', enemyUid: enemy.uid, amount: 3 })
    state = chip.state
    const wounded = state.enemies.find((slot) => slot.uid === enemy.uid)!
    expect(wounded.hp).toBe(3)
    expect(wounded.wounded).toBe(true)
    expect(state.players[0]!.gold).toBe(0)
    state = must(state, { type: 'advance', playerId: 'p0' }).state
    state = must(state, { type: 'advance', playerId: 'p0' }).state
    expect(state.turnSeat).toBe(1)
    const still = state.enemies.find((slot) => slot.uid === enemy.uid)!
    expect(still.hp).toBe(3)
    expect(still.wounded).toBe(true)
    state.phase = 'attack'
    state.players[1]!.flock = [makeInstance(state, 'mallard'), makeInstance(state, 'downy-guard'), makeInstance(state, 'downy-guard')]
    const finish = must(state, { type: 'strike', playerId: 'p1', enemyUid: enemy.uid, amount: 3 })
    expect(finish.state.players[1]!.gold).toBe(bounty)
    expect(finish.state.players[0]!.gold).toBe(0)
    expect(finish.state.enemies.some((slot) => slot.uid === enemy.uid)).toBe(false)
    expect(finish.events.some((event) => event.type === 'kill' && event.gold === bounty)).toBe(true)
  })

  it('awards spell damage gold only on a killing blow', () => {
    let state = fresh(5)
    state.phase = 'play'
    const smite = makeInstance(state, 'dive-bomb')
    state.players[0]!.hand = [smite]
    state.enemies = [{ uid: 'tank', defId: 'snapping-turtle', hp: 10, wounded: false, atkPenalty: 0 }]
    const chip = must(state, { type: 'play', playerId: 'p0', uid: smite.uid })
    expect(chip.state.players[0]!.gold).toBe(0)
    expect(chip.state.enemies.find((slot) => slot.uid === 'tank')!.hp).toBe(5)
    expect(chip.state.enemies.find((slot) => slot.uid === 'tank')!.wounded).toBe(true)

    state = fresh(6)
    state.phase = 'play'
    const bomb = makeInstance(state, 'dive-bomb')
    state.players[0]!.hand = [bomb]
    state.players[0]!.flock = [makeInstance(state, 'downy-guard'), makeInstance(state, 'downy-guard'), makeInstance(state, 'downy-guard')]
    state.enemies = [{ uid: 'minnow', defId: 'minnow-school', hp: 5, wounded: false, atkPenalty: 0 }]
    const kill = must(state, { type: 'play', playerId: 'p0', uid: bomb.uid })
    expect(kill.state.players[0]!.gold).toBe(getEnemy('minnow-school').bounty)
  })
})

describe('combat, decks, market, and winning', () => {
  it('deals starter decks and can reshuffle the discard into the draw pile', () => {
    const state = fresh(8)
    for (const player of state.players) {
      const all = [...player.deck, ...player.hand, ...player.discard, ...player.flock]
      expect(all).toHaveLength(10)
      expect(all.filter((card) => card.cardId === 'dabbling-duckling')).toHaveLength(5)
      expect(all.filter((card) => card.cardId === 'puddle-peck')).toHaveLength(3)
      expect(all.filter((card) => card.cardId === 'downy-guard')).toHaveLength(2)
      expect(player.hand).toHaveLength(HAND_SIZE)
    }
    let round = fresh(9)
    const keeper = round.players[0]!
    const pile = [...keeper.deck, ...keeper.hand]
    keeper.deck = []
    keeper.hand = []
    keeper.discard = pile
    const pass = (id: string) => {
      while (round.players[round.turnSeat]!.id === id && round.phase !== 'gameover') {
        const before = round.turnSeat
        round = must(round, { type: 'advance', playerId: id }).state
        if (round.turnSeat !== before) break
      }
    }
    pass('p0')
    pass('p1')
    pass('p2')
    pass('p3')
    expect(round.players[0]!.id).toBe('p0')
    expect(round.players[0]!.hand.length).toBe(5)
    const back = [...round.players[0]!.deck, ...round.players[0]!.hand, ...round.players[0]!.discard, ...round.players[0]!.flock]
    expect(back).toHaveLength(10)
    expect(round.log.some((line) => line.includes('reshuffles'))).toBe(true)
  })

  it('lets defense cancel retaliation and knocks a duck out when it does not', () => {
    let state = fresh(2)
    state.phase = 'attack'
    state.enemies[0] = { uid: 'frog', defId: 'minnow-school', hp: 5, wounded: false, atkPenalty: 0 }
    state.players[0]!.flock = [makeInstance(state, 'mallard')]
    state.players[0]!.hand = []
    const blocked = must(state, { type: 'strike', playerId: 'p0', enemyUid: 'frog', amount: 1 })
    expect(blocked.state.players[0]!.shield).toBe(14)
    expect(blocked.state.players[0]!.flock).toHaveLength(1)
    expect(blocked.state.players[0]!.gold).toBe(0)

    state = fresh(2)
    state.phase = 'attack'
    state.enemies[0] = { uid: 'pike', defId: 'northern-pike', hp: 9, wounded: false, atkPenalty: 0 }
    state.players[0]!.flock = [makeInstance(state, 'puddle-peck')]
    const broken = must(state, { type: 'strike', playerId: 'p0', enemyUid: 'pike', amount: 1 })
    expect(broken.state.players[0]!.gold).toBe(0)
    expect(broken.state.players[0]!.shield).toBeLessThan(14)
    expect(broken.state.players[0]!.flock).toHaveLength(0)

    state = fresh(2)
    state.phase = 'attack'
    state.enemies[0] = { uid: 'fox', defId: 'red-fox', hp: 13, wounded: false, atkPenalty: 0 }
    state.players[0]!.flock = [makeInstance(state, 'tufted-duck')]
    const anchored = must(state, { type: 'strike', playerId: 'p0', enemyUid: 'fox', amount: 1 })
    expect(anchored.state.players[0]!.flock).toHaveLength(1)
    expect(anchored.state.players[0]!.shield).toBeLessThan(14)
  })

  it('spends gold to buy a duck into the discard and refills the market', () => {
    let state = fresh(4)
    state.phase = 'buy'
    state.players[0]!.gold = 0
    state.players[0]!.buys = 1
    expect(applyAction(state, { type: 'buy', playerId: 'p0', marketIndex: 0 }).ok).toBe(false)
    state.players[0]!.gold = 30
    const card = state.market[0]!
    const cost = getCard(card.cardId).cost
    const bought = must(state, { type: 'buy', playerId: 'p0', marketIndex: 0 })
    expect(bought.state.players[0]!.gold).toBe(30 - cost)
    expect(bought.state.players[0]!.discard.some((item) => item.uid === card.uid)).toBe(true)
    expect(bought.state.market).toHaveLength(5)
    expect(bought.state.market.some((item) => item.uid === card.uid)).toBe(false)
  })

  it('ends the season on the Leviathan killing blow or when the rounds run out', () => {
    let state = fresh(11)
    state.phase = 'attack'
    state.enemies[0] = { uid: 'boss', defId: 'pond-leviathan', hp: 1, wounded: false, atkPenalty: 0 }
    state.players[0]!.flock = [makeInstance(state, 'mallard'), makeInstance(state, 'downy-guard'), makeInstance(state, 'downy-guard')]
    const slain = must(state, { type: 'strike', playerId: 'p0', enemyUid: 'boss', amount: 1 })
    expect(slain.state.phase).toBe('gameover')
    expect(slain.state.players[0]!.gold).toBe(getEnemy('pond-leviathan').bounty)
    expect(slain.state.winnerIds).toContain('p0')

    state = fresh(12)
    state.round = state.maxRounds
    state.turnSeat = 3
    state.phase = 'buy'
    state.players[2]!.vp = 5
    state.players[0]!.vp = 1
    const ended = must(state, { type: 'advance', playerId: 'p3' })
    expect(ended.state.phase).toBe('gameover')
    expect(ended.state.winnerIds).toEqual(['p2'])
  })

  it('hides other hunters hands', () => {
    const view = project(fresh(1), 'p0')
    expect(view.you.hand.length).toBe(5)
    const other = view.players.find((player) => player.id === 'p1')!
    expect('hand' in other).toBe(false)
    expect(other.handCount).toBe(5)
    expect(JSON.stringify(other)).not.toContain(fresh(1).players[1]!.hand[0]!.uid)
  })
})

describe('duck bots', () => {
  it('finishes a wounded enemy instead of biting the healthier one', () => {
    const state = fresh(15)
    state.phase = 'attack'
    state.turnSeat = 2
    state.players[2]!.flock = [makeInstance(state, 'mallard'), makeInstance(state, 'mallard')]
    state.enemies = [
      { uid: 'hurt', defId: 'bullfrog', hp: 3, wounded: true, atkPenalty: 0 },
      { uid: 'fat', defId: 'snapping-turtle', hp: 10, wounded: false, atkPenalty: 0 },
    ]
    const action = chooseBotAction(state, 'p2')
    expect(action).toMatchObject({ type: 'strike', enemyUid: 'hurt' })
    if (action.type === 'strike') {
      expect(attackRemaining(state, state.players[2]!)).toBeGreaterThanOrEqual(action.amount)
      expect(action.amount).toBeGreaterThanOrEqual(3)
    }
  })

  it('picks the richer killing blow when two enemies can be finished', () => {
    const state = fresh(16)
    state.phase = 'attack'
    state.turnSeat = 2
    state.players[2]!.flock = [makeInstance(state, 'mallard'), makeInstance(state, 'common-shelduck')]
    state.enemies = [
      { uid: 'small', defId: 'minnow-school', hp: 2, wounded: true, atkPenalty: 0 },
      { uid: 'rich', defId: 'weasel', hp: 2, wounded: true, atkPenalty: 0 },
    ]
    const action = chooseBotAction(state, 'p2')
    expect(action).toMatchObject({ type: 'strike', enemyUid: 'rich' })
  })

  it('chips the healthiest enemy when nothing can be finished', () => {
    const state = fresh(17)
    state.phase = 'attack'
    state.turnSeat = 2
    state.players[2]!.flock = [makeInstance(state, 'puddle-peck')]
    state.enemies = [
      { uid: 'low', defId: 'minnow-school', hp: 8, wounded: false, atkPenalty: 0 },
      { uid: 'high', defId: 'snapping-turtle', hp: 10, wounded: false, atkPenalty: 0 },
    ]
    const action = chooseBotAction(state, 'p2')
    expect(action).toMatchObject({ type: 'strike', enemyUid: 'high' })
  })
})

describe('opening season', () => {
  it('gives every hunter enough attack to threaten a tier-1 enemy, but a nip does not kill', () => {
    for (let seed = 1; seed <= 12; seed++) {
      let state = createGame(specs, seed)
      const id = 'p0'
      while (state.players[0]!.hand.length) {
        const card = state.players[0]!.hand[0]!
        state = must(state, { type: 'play', playerId: id, uid: card.uid }).state
      }
      expect(attackRemaining(state, state.players[0]!)).toBeGreaterThanOrEqual(6)
      for (const enemy of state.enemies) expect(enemy.hp).toBeLessThanOrEqual(6)
      const target = state.enemies[0]!
      const nipped = must(state, { type: 'advance', playerId: id }).state
      const after = must(nipped, { type: 'strike', playerId: id, enemyUid: target.uid, amount: 1 })
      expect(after.state.players[0]!.gold).toBe(0)
      expect(after.state.enemies.find((enemy) => enemy.uid === target.uid)!.hp).toBeLessThan(target.hp)
    }
  })
})
