import { getCard } from './cards'
import { applyAction, attackRemaining, autoRival, bonusProfile, planDamage, toEnemyPublic } from './engine'
import { bestFusion, needsRival } from './fusion'
import type { Action, CardInstance, GameState, PlayerState } from './types'

const DAMAGE_SPELLS = new Set(['smite', 'aoe', 'ambush_smite'])
const ENTER_SMITE = new Set(['enter_smite'])

function playTier(card: CardInstance): number {
  const def = getCard(card.cardId)
  if (def.type === 'spell' && !DAMAGE_SPELLS.has(def.ability.kind)) return 0
  if (def.type === 'duck' && !ENTER_SMITE.has(def.ability.kind)) return 1
  if (def.type === 'duck') return 2
  return 3
}

function spellIsWorthPlaying(state: GameState, player: PlayerState, card: CardInstance): boolean {
  const result = applyAction(state, { type: 'play', playerId: player.id, uid: card.uid })
  if (!result.ok) return false
  if (result.events.some((event) => event.type === 'kill' && event.playerId === player.id)) return true
  for (const enemy of result.state.enemies) {
    const previous = state.enemies.find((slot) => slot.uid === enemy.uid)
    if (previous && enemy.hp > 0 && enemy.hp <= 2 && enemy.hp < previous.hp) return false
  }
  return true
}

function aimedPlay(state: GameState, player: PlayerState, card: CardInstance): Action {
  if (needsRival(getCard(card.cardId).ability)) {
    return { type: 'play', playerId: player.id, uid: card.uid, targetId: autoRival(state, player)?.id }
  }
  return { type: 'play', playerId: player.id, uid: card.uid }
}

function choosePlay(state: GameState, player: PlayerState): Action | null {
  if (player.hand.length === 0) return null
  const tiers = [0, 1, 2, 3]
  for (const tier of tiers) {
    const options = player.hand.filter((card) => playTier(card) === tier)
    if (options.length === 0) continue
    const ranked = [...options].sort((a, b) => {
      const da = getCard(a.cardId)
      const db = getCard(b.cardId)
      return db.defense + db.attack - (da.defense + da.attack)
    })
    if (tier < 3) {
      const card = ranked[0]
      if (card) return aimedPlay(state, player, card)
    }
    for (const card of ranked) {
      if (spellIsWorthPlaying(state, player, card)) return aimedPlay(state, player, card)
    }
  }
  return null
}

/**
 * Bots finish a wounded enemy whenever the killing blow is in reach.
 * Chip damage is only spent when nothing can be finished, and it goes into
 * the healthiest threat so the bot does not hand the next player a free snipe
 * if a bigger target is sitting there.
 */
function chooseStrike(state: GameState, player: PlayerState): Action | null {
  const profile = bonusProfile(state, player)
  const pool = attackRemaining(state, player)
  if (pool < 1 || state.enemies.length === 0) return null

  const killable: { uid: string; amount: number; gold: number; vp: number; overflow: number }[] = []
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue
    const pub = toEnemyPublic(enemy)
    const bonus = pub.wounded ? profile.execute : profile.opening
    const need = Math.max(1, pub.hp - bonus)
    if (need > pool) continue
    const plan = planDamage(profile, pub, need, 'strike')
    if (!plan.killed) continue
    killable.push({ uid: enemy.uid, amount: need, gold: plan.gold, vp: plan.vp, overflow: plan.overflow })
  }
  if (killable.length > 0) {
    killable.sort((a, b) => b.gold - a.gold || b.vp - a.vp || a.overflow - b.overflow)
    const best = killable[0]!
    return { type: 'strike', playerId: player.id, enemyUid: best.uid, amount: best.amount }
  }

  const chunkiest = [...state.enemies].filter((enemy) => enemy.hp > 0).sort((a, b) => b.hp - a.hp)[0]
  if (!chunkiest) return null
  return { type: 'strike', playerId: player.id, enemyUid: chunkiest.uid, amount: pool }
}

function chooseBuy(state: GameState, player: PlayerState): Action | null {
  if (player.buys <= 0 || player.gold <= 0) return null
  let bestIndex = -1
  let bestScore = -Infinity
  for (let i = 0; i < state.market.length; i++) {
    const card = state.market[i]
    if (!card) continue
    const def = getCard(card.cardId)
    if (def.cost > player.gold) continue
    const score = def.type === 'duck' ? def.attack * 3 + def.defense * 1.5 + 2 : def.cost * 1.15 + 0.5
    if (score > bestScore) {
      bestScore = score
      bestIndex = i
    }
  }
  if (bestIndex < 0) return null
  return { type: 'buy', playerId: player.id, marketIndex: bestIndex }
}

export function chooseBotAction(state: GameState, playerId: string): Action {
  const player = state.players.find((candidate) => candidate.id === playerId)
  if (!player || state.phase === 'gameover') return { type: 'advance', playerId }
  if (state.players[state.turnSeat]?.id !== playerId) return { type: 'advance', playerId }
  if (state.phase === 'play') {
    const fuse = bestFusion(player.flock)
    if (fuse) return { type: 'fuse', playerId, uidA: fuse.uidA, uidB: fuse.uidB }
    return choosePlay(state, player) ?? { type: 'advance', playerId }
  }
  if (state.phase === 'attack') return chooseStrike(state, player) ?? { type: 'advance', playerId }
  if (state.phase === 'buy') return chooseBuy(state, player) ?? { type: 'advance', playerId }
  return { type: 'advance', playerId }
}
