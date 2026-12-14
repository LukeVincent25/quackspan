import { CARD_MAP, STARTER_DECK, getCard } from './cards'
import { getCommander } from './commanders'
import { BOSS_ID, TIER1_IDS, TIER2_IDS, TIER3_IDS, getEnemy } from './enemies'
import { needsRival } from './fusion'
import { fusionByHabitats } from './mythic'
import { shuffle } from './rng'
import { flockWideSynergy, habitatCounts, synergyAmbush, synergyGuard, synergyHeadline, synergyLabels } from './synergy'
import type {
  Ability,
  Action,
  ApplyResult,
  BonusProfile,
  CardInstance,
  DamageMode,
  DamagePlan,
  EnemyInstance,
  EnemyPublic,
  GameEvent,
  GameState,
  GameView,
  Habitat,
  PlayerState,
  PublicPlayer,
  SmiteTarget,
} from './types'

export const MAX_ROUNDS = 10
export const HAND_SIZE = 5
export const STARTING_SHIELD = 14
export const MARKET_SIZE = 5
export const ENEMY_SLOTS = 2

const SEAT_RIPPLE = [
  { x: 0.5, y: 0.74 },
  { x: 0.22, y: 0.52 },
  { x: 0.5, y: 0.28 },
  { x: 0.78, y: 0.52 },
]

function blankFlags(): Omit<
  PlayerState,
  | 'id'
  | 'name'
  | 'isBot'
  | 'seat'
  | 'gold'
  | 'vp'
  | 'shield'
  | 'maxShield'
  | 'deck'
  | 'hand'
  | 'discard'
  | 'flock'
  | 'commanderId'
  | 'nextAtkPenalty'
  | 'nextBuyTax'
> {
  return {
    attackSpent: 0,
    defenseSpent: 0,
    tempAtk: 0,
    tempDef: 0,
    guard: 0,
    fog: false,
    dodge: 0,
    ambushCharge: false,
    buys: 1,
    killsThisTurn: 0,
    struckThisTurn: false,
    cardsPlayed: 0,
    spellsPlayed: 0,
    ducksPlayed: 0,
    steadyVp: 0,
    shieldDamageThisTurn: 0,
    dunked: false,
  }
}

function resetFlags(player: PlayerState) {
  Object.assign(player, blankFlags())
}

function seasonOver(state: GameState) {
  return state.phase === 'gameover'
}

function pushLog(state: GameState, text: string) {
  state.log.push(text)
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40)
}

export function makeInstance(state: GameState, cardId: string): CardInstance {
  if (!CARD_MAP.has(cardId)) throw new Error(`Unknown card ${cardId}`)
  state.uid += 1
  return { uid: `c${state.uid}`, cardId }
}

function makeEnemy(state: GameState, defId: string, hp?: number): EnemyInstance {
  const def = getEnemy(defId)
  state.uid += 1
  return {
    uid: `e${state.uid}`,
    defId,
    hp: hp ?? def.hp,
    wounded: false,
    atkPenalty: 0,
  }
}

function active(state: GameState): PlayerState {
  const player = state.players[state.turnSeat]
  if (!player) throw new Error('No active player')
  return player
}

export function persists(ability: Ability): boolean {
  return (
    ability.kind === 'persist' ||
    ability.kind === 'sentinel' ||
    ability.kind === 'hold_draw' ||
    ability.kind === 'lily' ||
    ability.kind === 'regal'
  )
}

function isAnchor(ability: Ability): boolean {
  return ability.kind === 'anchor'
}

export interface DuckStat {
  uid: string
  atk: number
  def: number
}

export function flockStats(state: GameState, player: PlayerState): { attack: number; defense: number; per: DuckStat[] } {
  const counts = habitatCounts(player.flock)
  const per: DuckStat[] = player.flock.map((duck) => {
    const defn = getCard(duck.cardId)
    let atk = defn.attack
    let def = defn.defense
    const ability = defn.ability
    if (ability.kind === 'self_atk') atk += ability.n
    if (ability.kind === 'self_def') def += ability.n
    if (ability.kind === 'early' && state.round <= 2) atk += ability.n
    if (ability.kind === 'full_shield_def' && player.shield >= player.maxShield) def += ability.n
    if (ability.kind === 'lunge') {
      atk += ability.n
      def = Math.max(0, def - ability.defLoss)
    }
    if (ability.kind === 'shield_atk' && player.shield >= player.maxShield) atk += ability.n
    if (ability.kind === 'desperate' && player.shield <= 4) atk += ability.n
    if (ability.kind === 'low_shield_atk' && player.shield <= ability.threshold) atk += ability.n
    if (ability.kind === 'night' && state.round >= 4) atk += ability.n
    if (ability.kind === 'atk_per_gold') atk += Math.floor(player.gold / ability.per)
    if (ability.kind === 'wealthy_def') def += Math.floor(player.gold / ability.per)
    if (ability.kind === 'def_per_hand') def += ability.n * player.hand.length
    if (ability.kind === 'brood_def') {
      def += ability.n * player.hand.filter((card) => getCard(card.cardId).starter).length
    }
    if (ability.kind === 'wounded_hunter') {
      atk += ability.n * state.enemies.filter((enemy) => enemy.wounded && enemy.hp > 0).length
    }
    if (ability.kind === 'atk_if_flock' && player.flock.length >= ability.min) atk += ability.n
    if (ability.kind === 'solitary' && player.flock.length === 1) atk += ability.n
    if (ability.kind === 'chain_kill' && player.killsThisTurn > 0) atk += ability.n
    if (ability.kind === 'lily') def += ability.def
    if (ability.kind === 'regal') {
      atk += ability.atk
      def += ability.def
    }
    for (const other of player.flock) {
      if (other.uid === duck.uid) continue
      const otherAbility = getCard(other.cardId).ability
      if (otherAbility.kind === 'aura_atk') atk += otherAbility.n
      if (otherAbility.kind === 'aura_def') def += otherAbility.n
      if (otherAbility.kind === 'syn_atk' && defn.habitat === otherAbility.tag) atk += otherAbility.n
      if (otherAbility.kind === 'syn_def' && defn.habitat === otherAbility.tag) def += otherAbility.n
    }
    return { uid: duck.uid, atk: Math.max(0, atk), def: Math.max(0, def) }
  })
  const commanderDefense = player.commanderId === 'bulwark' ? 2 : 0
  const wide = flockWideSynergy(counts)
  return {
    attack: per.reduce((sum, duck) => sum + duck.atk, 0) + player.tempAtk + wide.atk,
    defense: per.reduce((sum, duck) => sum + duck.def, 0) + player.tempDef + commanderDefense + wide.def,
    per,
  }
}

export function attackRemaining(state: GameState, player: PlayerState): number {
  return Math.max(0, flockStats(state, player).attack - player.attackSpent)
}

export function defenseRemaining(state: GameState, player: PlayerState): number {
  return Math.max(0, flockStats(state, player).defense - player.defenseSpent)
}

export function bonusProfile(state: GameState, player: PlayerState): BonusProfile {
  const profile: BonusProfile = {
    attackRemaining: attackRemaining(state, player),
    defenseRemaining: defenseRemaining(state, player),
    guard: player.guard,
    fog: player.fog,
    dodge: player.dodge,
    ambushWhileFlock: false,
    ambushCharge: player.ambushCharge,
    execute: 0,
    opening: 0,
    snipeGold: 0,
    killGold: 0,
    killVp: 0,
    killDraw: 0,
    killHeal: 0,
    mercyDef: 0,
    riposte: 0,
    overkillMargin: 0,
    overkillVp: 0,
    bountyMinTier: 0,
    bountyGold: 0,
    killsThisTurn: player.killsThisTurn,
    struckThisTurn: player.struckThisTurn,
    shield: player.shield,
    maxShield: player.maxShield,
    vp: player.vp,
    gold: player.gold,
    dunked: player.dunked,
  }
  for (const duck of player.flock) {
    const ability = getCard(duck.cardId).ability
    if (ability.kind === 'execute') profile.execute += ability.n
    if (ability.kind === 'opening') profile.opening += ability.n
    if (ability.kind === 'snipe_gold') profile.snipeGold += ability.n
    if (ability.kind === 'kill_gold') profile.killGold += ability.n
    if (ability.kind === 'kill_vp') profile.killVp += ability.n
    if (ability.kind === 'kill_draw') profile.killDraw += ability.n
    if (ability.kind === 'kill_heal') profile.killHeal += ability.n
    if (ability.kind === 'mercy_def') profile.mercyDef += ability.n
    if (ability.kind === 'riposte') profile.riposte += ability.n
    if (ability.kind === 'overkill') {
      profile.overkillMargin = ability.margin
      profile.overkillVp += ability.vp
    }
    if (ability.kind === 'bounty_tier') {
      profile.bountyMinTier = ability.minTier
      profile.bountyGold += ability.n
    }
    if (ability.kind === 'guard') profile.guard += ability.n
    if (ability.kind === 'sentinel') profile.guard += ability.guard
    if (ability.kind === 'ambush') profile.ambushWhileFlock = true
  }
  const counts = habitatCounts(player.flock)
  profile.guard += synergyGuard(counts)
  if (synergyAmbush(counts)) profile.ambushWhileFlock = true
  if (player.commanderId === 'goldbeak') profile.killGold += 2
  if (player.commanderId === 'finisher') profile.execute += 2
  if (player.commanderId === 'reedwarden') profile.guard += 1
  return profile
}

export function toEnemyPublic(enemy: EnemyInstance): EnemyPublic {
  const def = getEnemy(enemy.defId)
  return {
    uid: enemy.uid,
    defId: enemy.defId,
    name: def.name,
    tier: def.tier,
    hp: enemy.hp,
    maxHp: def.hp,
    attack: def.attack,
    bounty: def.bounty,
    vp: def.vp,
    wounded: enemy.wounded,
    atkPenalty: enemy.atkPenalty,
    flavor: def.flavor,
    body: def.body,
    accent: def.accent,
  }
}

/**
 * Pure combat math. Enemy gold is included only when this hit kills.
 * Chip damage always yields gold 0, no matter how much HP it removes.
 */
export function planDamage(profile: BonusProfile, enemy: EnemyPublic, amount: number, mode: DamageMode): DamagePlan {
  const safeAmount = Math.max(0, Math.floor(amount))
  let bonus = 0
  if (mode === 'strike') bonus += enemy.wounded ? profile.execute : profile.opening
  const damage = safeAmount + bonus
  const killed = damage >= enemy.hp && damage > 0
  const wasWounded = enemy.wounded
  let gold = 0
  let vp = 0
  let draw = 0
  let heal = 0
  if (killed) {
    gold = enemy.bounty + profile.killGold
    if (wasWounded) gold += profile.snipeGold
    if (profile.bountyGold > 0 && enemy.tier >= profile.bountyMinTier) gold += profile.bountyGold
    vp = enemy.vp + profile.killVp
    const over = damage - enemy.hp
    if (mode === 'strike' && profile.overkillMargin > 0 && over >= profile.overkillMargin) vp += profile.overkillVp
    draw = profile.killDraw
    heal = profile.killHeal
  }
  const mercyApplied = !killed && mode === 'strike' ? profile.mercyDef : 0
  const defense = profile.defenseRemaining + mercyApplied
  let raw = Math.max(0, enemy.attack - enemy.atkPenalty - profile.guard)
  if (profile.fog) raw = Math.floor(raw / 2)
  const ambushStrike = mode === 'strike' && killed && (profile.ambushWhileFlock || profile.ambushCharge)
  const ambushSpell = mode === 'spell' && killed && profile.ambushCharge
  const ambushUsed = ambushStrike || ambushSpell
  const suppressed = mode === 'aoe' || mode === 'riposte' || ambushUsed
  const dodgeUsed = !suppressed && raw > 0 && profile.dodge > 0
  const retaliation = suppressed || dodgeUsed ? 0 : raw
  const blocked = Math.min(defense, retaliation)
  const overflow = retaliation - blocked
  const healedShield = Math.min(profile.maxShield, profile.shield + (killed ? heal : 0))
  const shieldAfter = Math.max(0, healedShield - overflow)
  const vpLossDunk = overflow > 0 && shieldAfter === 0 && !profile.dunked ? 1 : 0
  const remainingHp = killed ? 0 : Math.max(0, enemy.hp - damage)
  const note = killed
    ? `Killing blow — collect ${gold} gold and ${vp} Golden ${vp === 1 ? 'Egg' : 'Eggs'}.`
    : `Chip only — ${enemy.name} survives at ${remainingHp} HP. You gain 0 gold. The ${enemy.bounty}-gold bounty waits for the last hit.`
  return {
    damage,
    bonus,
    killed,
    gold,
    vp,
    draw,
    heal,
    retaliation,
    blocked,
    overflow,
    mercyApplied,
    dodgeUsed,
    ambushUsed,
    shieldAfter,
    vpLossDunk,
    remainingHp,
    note,
  }
}

function drawCards(state: GameState, player: PlayerState, count: number, events: GameEvent[]) {
  let drawn = 0
  for (let i = 0; i < count; i++) {
    if (player.deck.length === 0) {
      if (player.discard.length === 0) break
      const shuffled = shuffle(player.discard, state.rng)
      state.rng = shuffled.seed
      player.deck = shuffled.items
      player.discard = []
      events.push({ type: 'shuffle', playerId: player.id })
      pushLog(state, `${player.name} reshuffles the discard pile into the draw pile.`)
    }
    const card = player.deck.pop()
    if (!card) break
    player.hand.push(card)
    drawn += 1
  }
  if (drawn > 0) events.push({ type: 'draw', playerId: player.id, count: drawn })
}

function grantCardGold(state: GameState, player: PlayerState, amount: number, source: string, events: GameEvent[]) {
  if (amount <= 0) return
  player.gold += amount
  events.push({ type: 'gold', playerId: player.id, amount, reason: 'card' } as GameEvent)
  pushLog(state, `${player.name} gains ${amount} gold from ${source}. Enemy bounties are unchanged.`)
}

function healShield(player: PlayerState, amount: number) {
  player.shield = Math.min(player.maxShield, player.shield + amount)
}

function pickEnemy(state: GameState, target: SmiteTarget): EnemyInstance | null {
  const living = state.enemies.filter((enemy) => enemy.hp > 0)
  if (living.length === 0) return null
  const byHp = (list: EnemyInstance[], high: boolean) =>
    [...list].sort((a, b) => (high ? b.hp - a.hp : a.hp - b.hp))[0]!
  if (target === 'highest') return byHp(living, true)
  if (target === 'wounded') {
    const wounded = living.filter((enemy) => enemy.wounded)
    return byHp(wounded.length > 0 ? wounded : living, false)
  }
  return byHp(living, false)
}

function enemySlotPos(state: GameState, enemy: EnemyInstance): { x: number; y: number } {
  const index = Math.max(0, state.enemies.findIndex((slot) => slot.uid === enemy.uid))
  return index % 2 === 0 ? { x: 0.38, y: 0.46 } : { x: 0.64, y: 0.5 }
}

function knockout(state: GameState, player: PlayerState, events: GameEvent[]) {
  const stats = flockStats(state, player)
  const candidates = player.flock.filter((duck) => !isAnchor(getCard(duck.cardId).ability))
  if (candidates.length === 0) {
    pushLog(state, `${player.name}'s anchored ducks hold the pond.`)
    return
  }
  let worst = candidates[0]!
  let worstDef = Infinity
  for (const duck of candidates) {
    const stat = stats.per.find((row) => row.uid === duck.uid)
    const defense = stat?.def ?? 0
    if (defense < worstDef) {
      worst = duck
      worstDef = defense
    }
  }
  player.flock = player.flock.filter((duck) => duck.uid !== worst.uid)
  player.discard.push(worst)
  const name = getCard(worst.cardId).name
  pushLog(state, `${name} is knocked out of the pond!`)
  events.push({ type: 'knockout', playerId: player.id, cardId: worst.cardId })
}

function endGame(state: GameState, events: GameEvent[], reason: string) {
  if (state.phase === 'gameover') return
  state.phase = 'gameover'
  const ranked = [...state.players].sort((a, b) => b.vp - a.vp || b.gold - a.gold || b.shield - a.shield)
  const best = ranked[0]
  if (!best) return
  const winners = ranked.filter((player) => player.vp === best.vp && player.gold === best.gold && player.shield === best.shield)
  state.winnerIds = winners.map((player) => player.id)
  const names = winners.map((player) => player.name).join(' & ')
  pushLog(state, `${reason}. ${names} ${winners.length === 1 ? 'wins' : 'win'} with ${best.vp} Golden Eggs.`)
  events.push({ type: 'gameover', winnerIds: state.winnerIds, reason })
}

function replaceEnemy(state: GameState, dead: EnemyInstance, events: GameEvent[]) {
  const index = state.enemies.findIndex((enemy) => enemy.uid === dead.uid)
  if (index < 0) return
  const next = state.enemyDeck.shift()
  if (next) {
    state.enemies[index] = next
    const name = getEnemy(next.defId).name
    pushLog(state, `${name} surfaces in the open water.`)
    events.push({ type: 'spawn', enemyUid: next.uid, enemyName: name })
    if (next.defId === BOSS_ID) {
      pushLog(state, 'The Pond Leviathan rises. The season ends when it falls.')
    }
  } else {
    state.enemies.splice(index, 1)
    pushLog(state, 'That lane of the pond goes quiet.')
  }
}

function commitDamage(
  state: GameState,
  player: PlayerState,
  enemy: EnemyInstance,
  plan: DamagePlan,
  events: GameEvent[],
  mode: DamageMode,
) {
  const pub = toEnemyPublic(enemy)
  const pos = enemySlotPos(state, enemy)
  enemy.hp = Math.max(0, enemy.hp - plan.damage)
  if (plan.killed) {
    player.gold += plan.gold
    player.vp += plan.vp
    player.killsThisTurn += 1
    if (plan.heal > 0) healShield(player, plan.heal)
    pushLog(
      state,
      `${player.name} lands the killing blow on ${pub.name} and collects ${plan.gold} gold and ${plan.vp} Golden ${plan.vp === 1 ? 'Egg' : 'Eggs'}!`,
    )
    events.push({
      type: 'kill',
      playerId: player.id,
      enemyUid: enemy.uid,
      enemyName: pub.name,
      gold: plan.gold,
      vp: plan.vp,
      damage: plan.damage,
      killed: true,
      x: pos.x,
      y: pos.y,
    })
    if (plan.draw > 0) drawCards(state, player, plan.draw, events)
  } else {
    enemy.wounded = true
    pushLog(
      state,
      `${player.name} chips ${pub.name} for ${plan.damage}. It holds at ${enemy.hp} HP. No gold — the ${pub.bounty}-gold bounty still belongs to the killing blow.`,
    )
    events.push({
      type: 'chip',
      playerId: player.id,
      enemyUid: enemy.uid,
      enemyName: pub.name,
      damage: plan.damage,
      remaining: enemy.hp,
      gold: 0,
      bounty: pub.bounty,
      killed: false,
      x: pos.x,
      y: pos.y,
    })
  }

  if (plan.mercyApplied > 0) player.tempDef += plan.mercyApplied
  if (plan.dodgeUsed) player.dodge = Math.max(0, player.dodge - 1)
  if (mode === 'strike') player.struckThisTurn = true
  player.defenseSpent += plan.blocked

  if (plan.retaliation > 0 || plan.overflow > 0 || plan.blocked > 0) {
    events.push({
      type: 'retaliation',
      playerId: player.id,
      enemyName: pub.name,
      amount: plan.retaliation,
      blocked: plan.blocked,
      overflow: plan.overflow,
    })
  }
  if (plan.overflow > 0) {
    player.shield = Math.max(0, player.shield - plan.overflow)
    player.shieldDamageThisTurn += plan.overflow
    pushLog(
      state,
      `${pub.name} retaliates for ${plan.retaliation}. Defense blocks ${plan.blocked}. ${plan.overflow} punches through the pond shield.`,
    )
    knockout(state, player, events)
    if (plan.vpLossDunk > 0) {
      player.dunked = true
      if (player.vp > 0) {
        player.vp -= 1
        pushLog(state, `${player.name}'s shield breaks and a Golden Egg rolls into the reeds.`)
      } else {
        pushLog(state, `${player.name}'s shield breaks.`)
      }
    }
  } else if (plan.blocked > 0) {
    pushLog(state, `${player.name} weathers ${pub.name}'s retaliation. The flock holds.`)
  }

  if (plan.killed) {
    const defId = enemy.defId
    replaceEnemy(state, enemy, events)
    if (defId === BOSS_ID) {
      state.bossAlive = false
      endGame(state, events, `${player.name} landed the killing blow on the Pond Leviathan`)
    }
  }

  if (
    mode === 'strike' &&
    !plan.killed &&
    state.phase !== 'gameover' &&
    plan.overflow === 0 &&
    plan.blocked > 0 &&
    bonusProfile(state, player).riposte > 0 &&
    state.enemies.some((slot) => slot.uid === enemy.uid)
  ) {
    const riposte = bonusProfile(state, player).riposte
    const follow = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), riposte, 'riposte')
    commitDamage(state, player, enemy, follow, events, 'riposte')
  }
}

function trashStarters(state: GameState, player: PlayerState, count: number) {
  let left = count
  const piles = [player.discard, player.hand]
  const names: string[] = []
  for (const pile of piles) {
    for (let i = pile.length - 1; i >= 0 && left > 0; i--) {
      const card = pile[i]!
      if (!getCard(card.cardId).starter) continue
      pile.splice(i, 1)
      names.push(getCard(card.cardId).name)
      left -= 1
    }
  }
  if (names.length > 0) pushLog(state, `${player.name} molts away ${names.join(', ')}.`)
  else pushLog(state, `${player.name} finds nothing starter-shaped to molt.`)
}

function richestRival(state: GameState, player: PlayerState): PlayerState | null {
  const rivals = state.players.filter((candidate) => candidate.id !== player.id)
  rivals.sort((a, b) => b.gold - a.gold || b.vp - a.vp || a.seat - b.seat)
  return rivals[0] ?? null
}

export function autoRival(state: GameState, player: PlayerState): PlayerState | null {
  const rivals = state.players.filter((candidate) => candidate.id !== player.id)
  rivals.sort((a, b) => b.vp - a.vp || b.gold - a.gold || b.hand.length - a.hand.length || a.seat - b.seat)
  return rivals[0] ?? null
}

function applyDisruption(
  state: GameState,
  player: PlayerState,
  ability: Ability,
  target: PlayerState | null,
  events: GameEvent[],
  cardName: string,
): boolean {
  if (ability.kind === 'pilfer') {
    const rich = richestRival(state, player)
    const taken = Math.min(ability.n, rich?.gold ?? 0)
    if (rich && taken > 0) {
      rich.gold -= taken
      player.gold += taken
      pushLog(state, `${cardName} pilfers ${taken} gold from ${rich.name}.`)
      events.push({ type: 'disrupt', playerId: player.id, targetId: rich.id, text: `Pilfer ${taken} gold`, seat: rich.seat, amount: taken })
    } else {
      pushLog(state, `${cardName} finds no gold to pilfer.`)
    }
    return true
  }
  if (ability.kind === 'force_discard') {
    if (!target) return true
    const names: string[] = []
    let left = ability.n
    while (left > 0 && target.hand.length > 0) {
      const card = target.hand.pop()
      if (!card) break
      target.discard.push(card)
      names.push(getCard(card.cardId).name)
      left -= 1
    }
    pushLog(
      state,
      names.length > 0 ? `${cardName} forces ${target.name} to discard ${names.join(', ')}.` : `${target.name}'s hand is empty.`,
    )
    events.push({
      type: 'disrupt',
      playerId: player.id,
      targetId: target.id,
      text: names.length > 0 ? `Discard ${names.length}` : 'Empty hand',
      seat: target.seat,
      amount: names.length,
    })
    return true
  }
  if (ability.kind === 'shield_raid') {
    if (!target) return true
    const before = target.shield
    target.shield = Math.max(0, target.shield - ability.n)
    const dealt = before - target.shield
    pushLog(state, `${cardName} raids ${target.name}'s pond shield for ${dealt}.`)
    events.push({ type: 'disrupt', playerId: player.id, targetId: target.id, text: `−${dealt} shield`, seat: target.seat, amount: dealt })
    if (target.shield === 0) knockout(state, target, events)
    return true
  }
  if (ability.kind === 'weaken') {
    if (!target) return true
    target.nextAtkPenalty += ability.n
    pushLog(state, `${cardName} muddies ${target.name}. Their next turn loses ${ability.n} Attack.`)
    events.push({ type: 'disrupt', playerId: player.id, targetId: target.id, text: `−${ability.n} next attack`, seat: target.seat, amount: ability.n })
    return true
  }
  if (ability.kind === 'tax') {
    if (!target) return true
    target.nextBuyTax += ability.n
    pushLog(state, `Fog settles on ${target.name}. Their next buys cost +${ability.n} gold.`)
    events.push({ type: 'disrupt', playerId: player.id, targetId: target.id, text: `+${ability.n} buy cost`, seat: target.seat, amount: ability.n })
    return true
  }
  if (ability.kind === 'clog') {
    if (!target) return true
    const junk = makeInstance(state, ability.cardId)
    target.discard.push(junk)
    pushLog(state, `${cardName} slips a ${getCard(ability.cardId).name} into ${target.name}'s discard.`)
    events.push({ type: 'disrupt', playerId: player.id, targetId: target.id, text: 'Clogged!', seat: target.seat, cardId: ability.cardId })
    return true
  }
  return false
}

function noteSynergy(state: GameState, player: PlayerState, habitat: Habitat, events: GameEvent[], starter: boolean) {
  const counts = habitatCounts(player.flock)
  const n = counts[habitat]
  if (habitat === 'fancy' && n >= 2 && !starter) grantCardGold(state, player, 1, 'Fancy flock', events)
  if (habitat === 'fancy' && n === 3 && !starter) {
    player.vp += 1
    pushLog(state, `${player.name}'s court lays a Golden Egg.`)
  }
  if (habitat === 'dabbler' && n === 3) {
    pushLog(state, `${player.name}'s dabblers chain a card.`)
    drawCards(state, player, 1, events)
  }
  if (n !== 2 && n !== 3) return
  const label = synergyHeadline(habitat, n)
  if (!label) return
  pushLog(state, `${player.name} triggers ${label}`)
  events.push({ type: 'synergy', playerId: player.id, seat: player.seat, text: label })
}

function resolveSpell(state: GameState, player: PlayerState, ability: Ability, events: GameEvent[], cardName: string, target: PlayerState | null) {
  if (applyDisruption(state, player, ability, target, events, cardName)) return
  switch (ability.kind) {
    case 'spell_gold_draw':
      grantCardGold(state, player, ability.gold, cardName, events)
      drawCards(state, player, ability.draw, events)
      break
    case 'aoe': {
      const targets = [...state.enemies]
      for (const enemy of targets) {
        if (!state.enemies.includes(enemy)) continue
        const plan = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), ability.n, 'aoe')
        commitDamage(state, player, enemy, plan, events, 'aoe')
        if (state.phase === 'gameover') break
      }
      break
    }
    case 'heal':
      healShield(player, ability.n)
      pushLog(state, `${player.name} restores ${ability.n} pond shield.`)
      events.push({ type: 'heal', playerId: player.id, amount: ability.n })
      break
    case 'echo':
      drawCards(state, player, player.spellsPlayed > 0 ? ability.extra : ability.solo, events)
      break
    case 'draw':
      drawCards(state, player, ability.n, events)
      break
    case 'mud': {
      const enemy = pickEnemy(state, 'lowest')
      if (enemy) {
        enemy.atkPenalty += ability.n
        pushLog(state, `${getEnemy(enemy.defId).name} is muddied and deals ${ability.n} less retaliation.`)
      }
      break
    }
    case 'vp':
      player.vp += ability.n
      pushLog(state, `${player.name} gains ${ability.n} Golden ${ability.n === 1 ? 'Egg' : 'Eggs'}.`)
      break
    case 'smite': {
      const enemy = pickEnemy(state, ability.target)
      if (!enemy) break
      const plan = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), ability.n, 'spell')
      commitDamage(state, player, enemy, plan, events, 'spell')
      break
    }
    case 'fog':
      player.fog = true
      pushLog(state, `Fog rolls over the pond. Retaliation is halved this turn.`)
      break
    case 'rally':
      player.tempAtk += ability.atk
      player.tempDef += ability.def
      pushLog(state, `${player.name}'s flock surges by +${ability.atk} Attack and +${ability.def} Defense.`)
      break
    case 'ambush_smite': {
      player.ambushCharge = true
      const enemy = pickEnemy(state, ability.target)
      if (!enemy) {
        player.ambushCharge = false
        pushLog(state, 'The reeds close on empty water.')
        break
      }
      const plan = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), ability.n, 'spell')
      commitDamage(state, player, enemy, plan, events, 'spell')
      player.ambushCharge = false
      break
    }
    case 'bonus_attack':
      player.tempAtk += ability.n
      pushLog(state, `${player.name} gains ${ability.n} Attack this turn.`)
      break
    case 'trash_starters':
      trashStarters(state, player, ability.n)
      break
    case 'egg_cache':
      grantCardGold(state, player, ability.gold, cardName, events)
      player.vp += ability.vp
      pushLog(state, `${player.name} tucks away ${ability.vp} Golden ${ability.vp === 1 ? 'Egg' : 'Eggs'}.`)
      break
    case 'intimidate_draw':
      for (const enemy of state.enemies) enemy.atkPenalty += ability.n
      pushLog(state, `An alarm quack unsettles the pond. Retaliation drops by ${ability.n}.`)
      drawCards(state, player, ability.draw, events)
      break
    case 'recycle': {
      if (player.discard.length === 0) {
        pushLog(state, 'The current finds nothing in the discard to return.')
        break
      }
      let best = 0
      for (let i = 1; i < player.discard.length; i++) {
        if (getCard(player.discard[i]!.cardId).cost > getCard(player.discard[best]!.cardId).cost) best = i
      }
      const [card] = player.discard.splice(best, 1)
      if (card) {
        player.hand.push(card)
        pushLog(state, `${player.name} snatches ${getCard(card.cardId).name} back from the discard.`)
      }
      break
    }
    case 'draught':
      healShield(player, ability.heal)
      drawCards(state, player, ability.draw, events)
      pushLog(state, `${player.name} drinks the dew and restores ${ability.heal} shield.`)
      break
    case 'barricade':
      player.guard += ability.n
      pushLog(state, `Cattails brace the bank. Retaliation is reduced by ${ability.n} this turn.`)
      break
    case 'veil':
      player.dodge += 1
      pushLog(state, `${player.name} slips under an eclipse veil. The next retaliation misses.`)
      break
    case 'brood_call':
      player.discard.push(makeInstance(state, ability.cardId))
      player.buys += ability.buy
      pushLog(state, `${player.name} calls a duckling into the discard and gains +${ability.buy} buy.`)
      break
    case 'steady':
      player.steadyVp += ability.vp
      pushLog(state, `The water goes still. Take no shield damage and gain ${ability.vp} Golden Egg at end of turn.`)
      break
    default:
      break
  }
}

function resolveEnter(state: GameState, player: PlayerState, ability: Ability, events: GameEvent[], cardName: string, target: PlayerState | null) {
  if (applyDisruption(state, player, ability, target, events, cardName)) return
  switch (ability.kind) {
    case 'enter_heal':
      healShield(player, ability.n)
      pushLog(state, `${cardName} restores ${ability.n} pond shield.`)
      events.push({ type: 'heal', playerId: player.id, amount: ability.n })
      break
    case 'enter_gold':
      grantCardGold(state, player, ability.n, cardName, events)
      break
    case 'enter_draw':
      drawCards(state, player, ability.n, events)
      break
    case 'enter_vp':
      player.vp += ability.n
      pushLog(state, `${cardName} lays ${ability.n} Golden ${ability.n === 1 ? 'Egg' : 'Eggs'}.`)
      break
    case 'enter_smite': {
      const enemy = pickEnemy(state, ability.target)
      if (!enemy) break
      const plan = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), ability.n, 'spell')
      commitDamage(state, player, enemy, plan, events, 'spell')
      break
    }
    case 'enter_buy':
      player.buys += ability.n
      pushLog(state, `${cardName} grants +${ability.n} buy.`)
      break
    case 'guard_draw':
      player.guard += ability.guard
      drawCards(state, player, ability.draw, events)
      pushLog(state, `${cardName} calls a warning and steadies the flock.`)
      break
    case 'enter_fog':
      player.fog = true
      pushLog(state, `${cardName} eclipses the pond. Retaliation is halved this turn.`)
      break
    case 'enter_storm': {
      const targets = [...state.enemies]
      for (const enemy of targets) {
        if (!state.enemies.includes(enemy) || enemy.hp <= 0) continue
        const plan = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), ability.n, 'aoe')
        commitDamage(state, player, enemy, plan, events, 'aoe')
        if (state.phase === 'gameover') break
      }
      pushLog(state, `${cardName} cracks thunder across the pond.`)
      break
    }
    default:
      break
  }
}

function beginTurn(state: GameState, events: GameEvent[]) {
  const player = active(state)
  const penalty = player.nextAtkPenalty
  resetFlags(player)
  if (penalty > 0) {
    player.tempAtk -= penalty
    player.nextAtkPenalty = 0
    pushLog(state, `${player.name} is still muddy: −${penalty} Attack.`)
  }
  for (const duck of player.flock) {
    const ability = getCard(duck.cardId).ability
    if (ability.kind === 'hold_draw') {
      pushLog(state, `${getCard(duck.cardId).name} whistles up a card.`)
      drawCards(state, player, ability.n, events)
    }
  }
  drawCards(state, player, player.commanderId === 'broodmother' ? HAND_SIZE + 1 : HAND_SIZE, events)
  pushLog(state, `Round ${state.round}. ${player.name}'s turn — play ducks, then hunt. Bounties pay on the killing blow only.`)
  events.push({ type: 'turn', playerId: player.id, seat: player.seat })
}

function finishTurn(state: GameState, events: GameEvent[]) {
  const player = active(state)
  if (player.shieldDamageThisTurn === 0 && player.steadyVp > 0) {
    player.vp += player.steadyVp
    pushLog(state, `Still water favors ${player.name}: +${player.steadyVp} Golden Egg.`)
  }
  player.nextBuyTax = 0
  const staying: CardInstance[] = []
  for (const duck of player.flock) {
    if (persists(getCard(duck.cardId).ability)) staying.push(duck)
    else player.discard.push(duck)
  }
  events.push({ type: 'sweep', playerId: player.id, seat: player.seat })
  player.discard.push(...player.hand)
  player.hand = []
  player.flock = staying
  if (state.phase === 'gameover') return
  const seat = state.turnSeat
  if (seat === state.players.length - 1) {
    if (state.round >= state.maxRounds) {
      endGame(state, events, 'The season ends')
      return
    }
    state.round += 1
  }
  state.turnSeat = (seat + 1) % state.players.length
  state.phase = 'play'
  beginTurn(state, events)
}

function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(0.95, Math.max(0.05, value))
}

function rippleFor(state: GameState, seat: number, x?: number, y?: number): { x: number; y: number } {
  const base = SEAT_RIPPLE[seat] ?? SEAT_RIPPLE[0]!
  if (typeof x === 'number' && typeof y === 'number') {
    return { x: clamp01(x, base.x), y: clamp01(y, base.y) }
  }
  const rollX = ((state.rng = (Math.imul(1664525, state.rng) + 1013904223) >>> 0) / 4294967296) - 0.5
  const rollY = ((state.rng = (Math.imul(1664525, state.rng) + 1013904223) >>> 0) / 4294967296) - 0.5
  return {
    x: clamp01(base.x + rollX * 0.16, base.x),
    y: clamp01(base.y + rollY * 0.12, base.y),
  }
}

function ensureMarket(market: CardInstance[], deck: CardInstance[]) {
  const cheapDuck = (card: CardInstance) => {
    const def = getCard(card.cardId)
    return def.type === 'duck' && def.cost <= 3
  }
  const cheap = (card: CardInstance) => getCard(card.cardId).cost <= 3
  if (!market.some(cheap)) {
    const index = deck.findIndex(cheap)
    if (index >= 0 && market[0]) {
      const [swap] = deck.splice(index, 1)
      if (swap) {
        deck.push(market[0])
        market[0] = swap
      }
    }
  }
  if (!market.some((card) => getCard(card.cardId).type === 'duck')) {
    const index = deck.findIndex((card) => getCard(card.cardId).type === 'duck')
    const slot = market.length > 1 ? 1 : 0
    if (index >= 0 && market[slot]) {
      const [swap] = deck.splice(index, 1)
      if (swap) {
        deck.push(market[slot])
        market[slot] = swap
      }
    }
  }
  if (!market.some(cheapDuck)) {
    const index = deck.findIndex(cheapDuck)
    if (index >= 0 && market[0] && !cheapDuck(market[0])) {
      const [swap] = deck.splice(index, 1)
      if (swap) {
        deck.push(market[0])
        market[0] = swap
      }
    }
  }
}

export function createGame(specs: { id: string; name: string; isBot: boolean; commanderId?: string }[], seed: number): GameState {
  if (specs.length !== 4) throw new Error('Quackspan is played with 4 hunters')
  let rng = seed >>> 0 || 1
  const state: GameState = {
    seed: rng,
    rng,
    uid: 0,
    round: 1,
    maxRounds: MAX_ROUNDS,
    turnSeat: 0,
    phase: 'play',
    players: [],
    market: [],
    marketDeck: [],
    enemies: [],
    enemyDeck: [],
    log: [],
    winnerIds: [],
    bossAlive: true,
  }

  state.players = specs.map((spec, seat) => {
    const cards: CardInstance[] = []
    for (const part of STARTER_DECK) {
      for (let i = 0; i < part.count; i++) cards.push(makeInstance(state, part.id))
    }
    const commander = getCommander(spec.commanderId)
    const shuffled = shuffle(cards, state.rng)
    state.rng = shuffled.seed
    const deck = shuffled.items
    const opening = commander.id === 'broodmother' ? HAND_SIZE + 1 : HAND_SIZE
    const hand = deck.splice(0, opening)
    const shieldBonus = commander.id === 'bulwark' ? 4 : 0
    return {
      id: spec.id,
      name: spec.name,
      isBot: spec.isBot,
      seat,
      commanderId: commander.id,
      gold: commander.id === 'nestegg' ? 3 : 0,
      vp: commander.id === 'nestegg' ? 1 : 0,
      shield: STARTING_SHIELD + shieldBonus,
      maxShield: STARTING_SHIELD + shieldBonus,
      deck,
      hand,
      discard: [],
      flock: [],
      ...blankFlags(),
      nextAtkPenalty: 0,
      nextBuyTax: 0,
    }
  })

  const recruitable = [...CARD_MAP.values()]
    .filter((card) => !card.starter && !card.mythic && !card.token)
    .map((card) => makeInstance(state, card.id))
  const marketShuffle = shuffle(recruitable, state.rng)
  state.rng = marketShuffle.seed
  state.marketDeck = marketShuffle.items
  state.market = state.marketDeck.splice(0, MARKET_SIZE)
  ensureMarket(state.market, state.marketDeck)

  const spawn = (id: string) => makeEnemy(state, id)
  const tier1 = shuffle(TIER1_IDS.map(spawn), state.rng)
  state.rng = tier1.seed
  const tier2 = shuffle(TIER2_IDS.map(spawn), state.rng)
  state.rng = tier2.seed
  const tier3 = shuffle(TIER3_IDS.map(spawn), state.rng)
  state.rng = tier3.seed
  const queue = [...tier1.items, ...tier2.items, ...tier3.items, spawn('alligator'), spawn(BOSS_ID)]
  state.enemies = queue.splice(0, ENEMY_SLOTS)
  state.enemyDeck = queue

  const opener = state.players[0]!
  pushLog(state, `The pond opens. ${opener.name} leads. Enemy gold pays only on the killing blow.`)
  for (const player of state.players) {
    pushLog(state, `${player.name} is commanded by ${getCommander(player.commanderId).name}: ${getCommander(player.commanderId).passive}`)
  }
  return state
}

function fail(prev: GameState, error: string): ApplyResult {
  return { ok: false, error, state: prev, events: [] }
}

export function applyAction(prev: GameState, action: Action): ApplyResult {
  if (prev.phase === 'gameover' && action.type !== 'emote') return fail(prev, 'The season is over')
  const state = structuredClone(prev) as GameState
  const events: GameEvent[] = []
  const player = state.players.find((candidate) => candidate.id === action.playerId)
  if (!player) return fail(prev, 'Unknown hunter')

  if (action.type === 'emote') {
    events.push({ type: 'emote', playerId: player.id, emote: action.emote, seat: player.seat })
    pushLog(state, `${player.name}: Quack!`)
    return { ok: true, state, events }
  }

  const current = active(state)
  if (current.id !== player.id) return fail(prev, 'Not your turn')

  if (action.type === 'advance') {
    if (state.phase === 'play') {
      state.phase = 'attack'
      pushLog(state, `${player.name} takes the flock hunting.`)
    } else if (state.phase === 'attack') {
      state.phase = 'buy'
      pushLog(state, `${player.name} paddles to the pond market.`)
    } else if (state.phase === 'buy') {
      finishTurn(state, events)
    }
    events.push({ type: 'phase', playerId: player.id, text: state.phase })
    return { ok: true, state, events }
  }

  if (action.type === 'fuse') {
    if (state.phase !== 'play') return fail(prev, 'You can only fuse during the Play phase')
    const left = player.flock.find((card) => card.uid === action.uidA)
    const right = player.flock.find((card) => card.uid === action.uidB)
    if (!left || !right || left.uid === right.uid) return fail(prev, 'Choose two ducks on your pond')
    const leftDef = getCard(left.cardId)
    const rightDef = getCard(right.cardId)
    if (leftDef.type !== 'duck' || rightDef.type !== 'duck' || leftDef.mythic || rightDef.mythic || leftDef.token || rightDef.token) {
      return fail(prev, 'Only two ordinary ducks can fuse')
    }
    if (leftDef.habitat === 'spell' || rightDef.habitat === 'spell') return fail(prev, 'Those flocks do not fuse')
    const myth = fusionByHabitats(leftDef.habitat, rightDef.habitat)
    if (!myth) return fail(prev, 'Those flocks do not fuse')
    player.flock = player.flock.filter((card) => card.uid !== left.uid && card.uid !== right.uid)
    const born = makeInstance(state, myth.id)
    player.flock.push(born)
    player.ducksPlayed += 1
    const point = rippleFor(state, player.seat, 0.5, 0.42)
    pushLog(state, `${player.name} fuses ${leftDef.name} and ${rightDef.name} into ${myth.name}!`)
    events.push({
      type: 'fuse',
      playerId: player.id,
      cardId: myth.id,
      text: myth.name,
      x: point.x,
      y: point.y,
      seat: player.seat,
    })
    const rival = needsRival(myth.ability) ? autoRival(state, player) : null
    resolveEnter(state, player, myth.ability, events, myth.name, rival)
    if (myth.habitat !== 'spell') noteSynergy(state, player, myth.habitat, events, false)
    if (player.commanderId === 'scout' && myth.attack >= 3) {
      pushLog(state, `${getCommander('scout').name} kicks up an extra card.`)
      drawCards(state, player, 1, events)
    }
    return { ok: true, state, events }
  }

  if (action.type === 'play') {
    if (state.phase !== 'play') return fail(prev, 'You can only play cards during the Play phase')
    const index = player.hand.findIndex((card) => card.uid === action.uid)
    if (index < 0) return fail(prev, 'That card is not in your hand')
    const peeked = player.hand[index]
    if (!peeked) return fail(prev, 'That card is not in your hand')
    const peekedDef = getCard(peeked.cardId)
    let rival: PlayerState | null = null
    if (needsRival(peekedDef.ability)) {
      rival = state.players.find((candidate) => candidate.id === action.targetId && candidate.id !== player.id) ?? null
      if (!rival) return fail(prev, 'Choose a rival')
    }
    const [card] = player.hand.splice(index, 1)
    if (!card) return fail(prev, 'That card is not in your hand')
    const def = peekedDef
    const point = rippleFor(state, player.seat, action.x, action.y)
    events.push({
      type: 'ripple',
      playerId: player.id,
      cardId: card.cardId,
      seat: player.seat,
      x: point.x,
      y: point.y,
    })
    events.push({ type: 'play', playerId: player.id, cardId: card.cardId, text: def.name, x: point.x, y: point.y, seat: player.seat })
    player.cardsPlayed += 1
    if (def.type === 'duck') {
      player.flock.push(card)
      player.ducksPlayed += 1
      pushLog(state, `${player.name} plays ${def.name} onto the pond.`)
      resolveEnter(state, player, def.ability, events, def.name, rival)
      if (def.habitat !== 'spell') noteSynergy(state, player, def.habitat, events, Boolean(def.starter))
      if (player.commanderId === 'scout' && def.attack >= 3) {
        pushLog(state, `${getCommander('scout').name} kicks up an extra card.`)
        drawCards(state, player, 1, events)
      }
    } else {
      pushLog(state, `${player.name} casts ${def.name}.`)
      if (player.commanderId === 'hexbill' && player.spellsPlayed === 0) {
        player.tempAtk += 2
        pushLog(state, `${getCommander('hexbill').name} turns the spell into +2 Attack.`)
      }
      if (habitatCounts(player.flock).sky >= 2) {
        player.tempAtk += 2
        pushLog(state, `${player.name} spellweaves +2 Attack and draws.`)
        drawCards(state, player, 1, events)
        events.push({ type: 'synergy', playerId: player.id, seat: player.seat, text: 'Sky Spellweave!' })
      }
      resolveSpell(state, player, def.ability, events, def.name, rival)
      player.spellsPlayed += 1
      player.discard.push(card)
    }
    return { ok: true, state, events }
  }

  if (action.type === 'strike') {
    if (state.phase !== 'attack') return fail(prev, 'You can only strike during the Hunt phase')
    const amount = Math.floor(action.amount)
    if (!Number.isFinite(amount) || amount < 1) return fail(prev, 'Commit at least 1 attack')
    const pool = attackRemaining(state, player)
    if (amount > pool) return fail(prev, 'You do not have that much attack')
    const enemy = state.enemies.find((slot) => slot.uid === action.enemyUid && slot.hp > 0)
    if (!enemy) return fail(prev, 'That enemy is not in the pond')
    player.attackSpent += amount
    const plan = planDamage(bonusProfile(state, player), toEnemyPublic(enemy), amount, 'strike')
    // attackSpent is already included in the profile's attack remaining, but damage math
    // does not depend on it. Spending first is correct for the pool; profile was built
    // AFTER the spend, which would shrink execute? No, execute is not based on remaining.
    // defenseRemaining is unchanged by attackSpent. Good.
    // BUG: bonusProfile was called AFTER attackSpent increased. That's fine.
    // BUT planDamage opening/execute doesn't use attack remaining. Good.
    // Wait: we built profile AFTER spending, so attackRemaining is lower. Not used by planDamage except stored.
    // Mercy/defense still correct. Good.
    const splashTargets = state.enemies.filter((slot) => slot.uid !== enemy.uid).map((slot) => slot.uid)
    commitDamage(state, player, enemy, plan, events, 'strike')
    if (player.commanderId === 'splash' && !seasonOver(state)) {
      for (const uid of splashTargets) {
        const other = state.enemies.find((slot) => slot.uid === uid && slot.hp > 0)
        if (!other || seasonOver(state)) continue
        const wake = planDamage(bonusProfile(state, player), toEnemyPublic(other), 1, 'aoe')
        commitDamage(state, player, other, wake, events, 'aoe')
      }
    }
    events.push({
      type: 'strike',
      playerId: player.id,
      enemyUid: action.enemyUid,
      damage: plan.damage,
      killed: plan.killed,
      gold: plan.gold,
    })
    return { ok: true, state, events }
  }

  if (action.type === 'buy') {
    if (state.phase !== 'buy') return fail(prev, 'You can only recruit during the Market phase')
    if (player.buys <= 0) return fail(prev, 'You have no buys left')
    const card = state.market[action.marketIndex]
    if (!card) return fail(prev, 'That market perch is empty')
    const def = getCard(card.cardId)
    let price = def.cost - (player.commanderId === 'bargain' ? 1 : 0)
    if (def.type === 'spell' && habitatCounts(player.flock).sky >= 2) price -= 1
    price += player.nextBuyTax
    price = Math.max(0, price)
    if (player.gold < price) return fail(prev, `You need ${price} gold`)
    player.gold -= price
    player.buys -= 1
    state.market.splice(action.marketIndex, 1)
    player.discard.push(card)
    const refill = state.marketDeck.pop()
    if (refill) state.market.splice(action.marketIndex, 0, refill)
    pushLog(state, `${player.name} recruits ${def.name} for ${price} gold.`)
    events.push({ type: 'buy', playerId: player.id, cardId: card.cardId, amount: price, seat: player.seat })
    return { ok: true, state, events }
  }

  return fail(prev, 'Unknown action')
}

function publicPlayer(state: GameState, player: PlayerState, viewerId: string): PublicPlayer {
  return {
    id: player.id,
    name: player.name,
    seat: player.seat,
    isBot: player.isBot,
    connected: true,
    gold: player.gold,
    vp: player.vp,
    shield: player.shield,
    maxShield: player.maxShield,
    handCount: player.hand.length,
    deckCount: player.deck.length,
    discard: player.discard.map((card) => ({ uid: card.uid, cardId: card.cardId })),
    flock: player.flock.map((card) => ({ uid: card.uid, cardId: card.cardId })),
    attackRemaining: attackRemaining(state, player),
    defenseRemaining: defenseRemaining(state, player),
    isActive: state.players[state.turnSeat]?.id === player.id && state.phase !== 'gameover',
    isYou: player.id === viewerId,
    commanderId: player.commanderId,
  }
}

export function project(state: GameState, viewerId: string): GameView {
  const you = state.players.find((player) => player.id === viewerId) ?? state.players[0]!
  const base = publicPlayer(state, you, viewerId)
  return {
    round: state.round,
    maxRounds: state.maxRounds,
    phase: state.phase,
    turnSeat: state.turnSeat,
    activePlayerId: state.players[state.turnSeat]?.id ?? you.id,
    you: {
      ...base,
      hand: you.hand.map((card) => ({ uid: card.uid, cardId: card.cardId })),
      buys: you.buys,
      profile: bonusProfile(state, you),
    },
    players: state.players.map((player) => publicPlayer(state, player, viewerId)),
    market: state.market.map((card) => ({ uid: card.uid, cardId: card.cardId })),
    marketCount: state.marketDeck.length,
    enemies: state.enemies.map(toEnemyPublic),
    enemyDeckCount: state.enemyDeck.length,
    bossLurking: state.bossAlive && state.enemyDeck.some((enemy) => enemy.defId === BOSS_ID) && !state.enemies.some((enemy) => enemy.defId === BOSS_ID),
    log: state.log.slice(-24),
    winnerIds: state.winnerIds,
    synergies: synergyLabels(currentFlock(state)),
  }
}

function currentFlock(state: GameState): { cardId: string }[] {
  if (state.phase === 'gameover') return []
  return state.players[state.turnSeat]?.flock ?? []
}

export function dealShowcase(state: GameState) {
  const you = state.players[0]
  if (!you) return
  const take = (id: string) => {
    for (const pile of [you.hand, you.deck, you.discard, you.flock]) {
      const index = pile.findIndex((card) => card.cardId === id)
      if (index >= 0) return pile.splice(index, 1)[0]!
    }
    return makeInstance(state, id)
  }
  const hand = [take('puddle-peck'), take('puddle-peck'), take('downy-guard'), take('dabbling-duckling'), take('muddy-waters')]
  you.deck.push(...you.hand)
  you.hand = hand
}
