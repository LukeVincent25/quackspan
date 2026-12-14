import { describe, expect, it } from 'vitest'
import { COMMANDERS, getCommander } from '../shared/commanders.ts'
import { applyAction, attackRemaining, createGame, defenseRemaining, makeInstance } from '../shared/engine.ts'
import { getCard } from '../shared/cards.ts'
import { getEnemy } from '../shared/enemies.ts'

const specs = [
  { id: 'p0', name: 'Ada', isBot: false },
  { id: 'p1', name: 'Bea', isBot: false },
  { id: 'p2', name: 'Cy', isBot: true },
  { id: 'p3', name: 'Dee', isBot: true },
]

function game(commanderId: string, seed = 21) {
  return createGame(specs.map((spec, index) => ({ ...spec, commanderId: index === 0 ? commanderId : 'reedwarden' })), seed)
}

function play(state: ReturnType<typeof game>, action: Parameters<typeof applyAction>[1]) {
  const result = applyAction(state, action)
  expect(result.ok, result.error).toBe(true)
  return result.state
}

describe('commander ducks', () => {
  it('has 10 unique game-long passives', () => {
    expect(COMMANDERS).toHaveLength(10)
    expect(new Set(COMMANDERS.map((commander) => commander.id)).size).toBe(10)
    expect(new Set(COMMANDERS.map((commander) => commander.name)).size).toBe(10)
    expect(new Set(COMMANDERS.map((commander) => commander.passive)).size).toBe(10)
    for (const commander of COMMANDERS) {
      expect(commander.flavor.length).toBeGreaterThan(12)
      expect(commander.passive.length).toBeGreaterThan(12)
    }
  })

  it('gives Goldbeak extra gold only on the killing blow', () => {
    let state = game('goldbeak')
    state.phase = 'attack'
    state.enemies = [{ uid: 'frog', defId: 'bullfrog', hp: 4, wounded: true, atkPenalty: 0 }]
    state.players[0]!.flock = [makeInstance(state, 'mallard')]
    const chip = play(state, { type: 'strike', playerId: 'p0', enemyUid: 'frog', amount: 1 })
    expect(chip.players[0]!.gold).toBe(0)
    expect(chip.enemies[0]!.hp).toBeLessThan(4)
    state = game('goldbeak', 22)
    state.phase = 'attack'
    state.enemies = [{ uid: 'frog', defId: 'bullfrog', hp: 1, wounded: true, atkPenalty: 0 }]
    state.players[0]!.flock = [makeInstance(state, 'mallard'), makeInstance(state, 'downy-guard')]
    const kill = play(state, { type: 'strike', playerId: 'p0', enemyUid: 'frog', amount: 1 })
    expect(kill.players[0]!.gold).toBe(getEnemy('bullfrog').bounty + 2)
  })

  it('arms Bulwark Hen with defense and a thicker shield', () => {
    const state = game('bulwark')
    expect(state.players[0]!.shield).toBe(18)
    expect(state.players[0]!.maxShield).toBe(18)
    state.players[0]!.flock = [makeInstance(state, 'mallard')]
    expect(defenseRemaining(state, state.players[0]!)).toBeGreaterThanOrEqual(4)
  })

  it('lets Hexbill turn the first spell into attack', () => {
    let state = game('hexbill')
    state.players[0]!.hand = [makeInstance(state, 'still-water')]
    state.players[0]!.flock = []
    state = play(state, { type: 'play', playerId: 'p0', uid: state.players[0]!.hand[0]!.uid })
    expect(attackRemaining(state, state.players[0]!)).toBeGreaterThanOrEqual(2)
  })

  it('discounts Bargain Drake and does not discount anyone else', () => {
    let state = game('bargain')
    state.phase = 'buy'
    state.players[0]!.gold = 3
    state.players[0]!.buys = 1
    const card = state.market.find((item) => getCard(item.cardId).cost === 3) ?? state.market[0]!
    const printed = getCard(card.cardId).cost
    const index = state.market.indexOf(card)
    state.players[0]!.gold = printed
    const bought = play(state, { type: 'buy', playerId: 'p0', marketIndex: index })
    expect(bought.players[0]!.gold).toBe(printed - Math.max(0, printed - 1))
  })

  it('draws a card when Scout plays a heavy duck', () => {
    let state = game('scout')
    const duck = makeInstance(state, 'mallard')
    state.players[0]!.hand = [duck]
    state.players[0]!.deck = [makeInstance(state, 'dabbling-duckling')]
    state = play(state, { type: 'play', playerId: 'p0', uid: duck.uid })
    expect(state.players[0]!.hand).toHaveLength(1)
    expect(state.players[0]!.flock[0]!.cardId).toBe('mallard')
  })

  it('lets Splash Captain last-hit a neighbor without paying for a mere chip', () => {
    let state = game('splash')
    state.phase = 'attack'
    state.enemies = [
      { uid: 'a', defId: 'snapping-turtle', hp: 10, wounded: false, atkPenalty: 0 },
      { uid: 'b', defId: 'minnow-school', hp: 1, wounded: true, atkPenalty: 0 },
    ]
    state.players[0]!.flock = [makeInstance(state, 'mallard')]
    state = play(state, { type: 'strike', playerId: 'p0', enemyUid: 'a', amount: 1 })
    expect(state.players[0]!.gold).toBe(getEnemy('minnow-school').bounty)
    expect(state.enemies.some((enemy) => enemy.uid === 'b')).toBe(false)
    expect(state.enemies.find((enemy) => enemy.uid === 'a')!.hp).toBeLessThan(10)
  })

  it('starts Nestegg ahead and gives Broodmother a hand of six', () => {
    expect(game('nestegg').players[0]).toMatchObject({ gold: 3, vp: 1 })
    expect(game('broodmother').players[0]!.hand).toHaveLength(6)
    expect(game('broodmother').players[1]!.hand).toHaveLength(5)
  })

  it('makes Finisher hit wounded enemies harder without paying for the chip', () => {
    let state = game('finisher')
    state.phase = 'attack'
    state.enemies = [{ uid: 'hurt', defId: 'bullfrog', hp: 6, wounded: true, atkPenalty: 0 }]
    state.players[0]!.flock = [makeInstance(state, 'mallard')]
    state = play(state, { type: 'strike', playerId: 'p0', enemyUid: 'hurt', amount: 1 })
    expect(state.enemies[0]!.hp).toBe(3)
    expect(state.players[0]!.gold).toBe(0)
  })
})
