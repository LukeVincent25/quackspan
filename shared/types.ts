export type Habitat = 'dabbler' | 'diver' | 'reed' | 'sky' | 'fancy'
export type CardType = 'duck' | 'spell'
export type SmiteTarget = 'lowest' | 'highest' | 'wounded'
export type Phase = 'play' | 'attack' | 'buy' | 'gameover'
export type DamageMode = 'strike' | 'spell' | 'aoe' | 'riposte'

export type Pattern =
  | 'solid'
  | 'speckle'
  | 'bar'
  | 'collar'
  | 'mask'
  | 'crest'
  | 'tuft'
  | 'stripe'
  | 'patch'
  | 'iridescent'

export type BillShape = 'flat' | 'spoon' | 'narrow' | 'hook' | 'small'
export type Pose = 'swim' | 'flap' | 'dive' | 'stand' | 'preen'

export type Scene =
  | 'pond'
  | 'marsh'
  | 'forest'
  | 'arctic'
  | 'coast'
  | 'rapids'
  | 'sunset'
  | 'night'
  | 'aurora'
  | 'cosmic'
  | 'wizard'
  | 'pirate'
  | 'knight'
  | 'jazz'
  | 'bath'
  | 'samurai'
  | 'mushroom'
  | 'tea'
  | 'storm'
  | 'royal'
  | 'picnic'

export type Outfit = 'none' | 'wizard' | 'pirate' | 'knight' | 'dj' | 'samurai' | 'crown' | 'scarf' | 'goggles'

export interface ArtSpec {
  seed: number
  body: string
  head: string
  bill: string
  wing: string
  belly: string
  accent: string
  water: string
  sky: string
  pattern: Pattern
  billShape: BillShape
  pose: Pose
  crest: boolean
  tuft: boolean
  eyeRing: boolean
  scene: Scene
  outfit: Outfit
}

export type Ability =
  | { kind: 'early'; n: number }
  | { kind: 'opening'; n: number }
  | { kind: 'full_shield_def'; n: number }
  | { kind: 'aura_atk'; n: number }
  | { kind: 'aura_def'; n: number }
  | { kind: 'syn_atk'; tag: Habitat; n: number }
  | { kind: 'syn_def'; tag: Habitat; n: number }
  | { kind: 'self_atk'; n: number }
  | { kind: 'self_def'; n: number }
  | { kind: 'execute'; n: number }
  | { kind: 'mercy_def'; n: number }
  | { kind: 'snipe_gold'; n: number }
  | { kind: 'persist' }
  | { kind: 'kill_draw'; n: number }
  | { kind: 'kill_gold'; n: number }
  | { kind: 'kill_vp'; n: number }
  | { kind: 'guard'; n: number }
  | { kind: 'anchor' }
  | { kind: 'enter_heal'; n: number }
  | { kind: 'enter_gold'; n: number }
  | { kind: 'sentinel'; guard: number }
  | { kind: 'atk_if_flock'; min: number; n: number }
  | { kind: 'atk_per_gold'; per: number }
  | { kind: 'def_per_hand'; n: number }
  | { kind: 'wounded_hunter'; n: number }
  | { kind: 'night'; n: number }
  | { kind: 'lunge'; n: number; defLoss: number }
  | { kind: 'shield_atk'; n: number }
  | { kind: 'desperate'; n: number }
  | { kind: 'enter_smite'; n: number; target: SmiteTarget }
  | { kind: 'enter_draw'; n: number }
  | { kind: 'enter_vp'; n: number }
  | { kind: 'low_shield_atk'; threshold: number; n: number }
  | { kind: 'solitary'; n: number }
  | { kind: 'riposte'; n: number }
  | { kind: 'brood_def'; n: number }
  | { kind: 'hold_draw'; n: number }
  | { kind: 'chain_kill'; n: number }
  | { kind: 'wealthy_def'; per: number }
  | { kind: 'enter_buy'; n: number }
  | { kind: 'guard_draw'; guard: number; draw: number }
  | { kind: 'kill_heal'; n: number }
  | { kind: 'enter_fog' }
  | { kind: 'lily'; def: number }
  | { kind: 'ambush' }
  | { kind: 'bounty_tier'; minTier: number; n: number }
  | { kind: 'regal'; atk: number; def: number }
  | { kind: 'overkill'; margin: number; vp: number }
  | { kind: 'spell_gold_draw'; gold: number; draw: number }
  | { kind: 'aoe'; n: number }
  | { kind: 'heal'; n: number }
  | { kind: 'echo'; solo: number; extra: number }
  | { kind: 'draw'; n: number }
  | { kind: 'mud'; n: number }
  | { kind: 'vp'; n: number }
  | { kind: 'smite'; n: number; target: SmiteTarget }
  | { kind: 'fog' }
  | { kind: 'rally'; atk: number; def: number }
  | { kind: 'ambush_smite'; n: number; target: SmiteTarget }
  | { kind: 'bonus_attack'; n: number }
  | { kind: 'trash_starters'; n: number }
  | { kind: 'egg_cache'; gold: number; vp: number }
  | { kind: 'intimidate_draw'; n: number; draw: number }
  | { kind: 'recycle' }
  | { kind: 'draught'; heal: number; draw: number }
  | { kind: 'barricade'; n: number }
  | { kind: 'veil' }
  | { kind: 'brood_call'; cardId: string; buy: number }
  | { kind: 'steady'; vp: number }
  | { kind: 'pilfer'; n: number }
  | { kind: 'force_discard'; n: number }
  | { kind: 'shield_raid'; n: number }
  | { kind: 'weaken'; n: number }
  | { kind: 'tax'; n: number }
  | { kind: 'clog'; cardId: string }
  | { kind: 'enter_storm'; n: number }
  | { kind: 'token' }

export interface CardDef {
  id: string
  name: string
  latin: string
  type: CardType
  habitat: Habitat | 'spell'
  attack: number
  defense: number
  cost: number
  flavor: string
  abilityText: string
  ability: Ability
  art: ArtSpec
  starter?: boolean
  /** Fusion-only. Never enters the Pond Market. */
  mythic?: boolean
  /** Junk token. Never sold. */
  token?: boolean
  fusion?: { a: Habitat; b: Habitat }
}

export interface CardInstance {
  uid: string
  cardId: string
}

export interface EnemyDef {
  id: string
  name: string
  tier: 1 | 2 | 3 | 4
  hp: number
  attack: number
  bounty: number
  vp: number
  flavor: string
  body: string
  accent: string
}

export interface EnemyInstance {
  uid: string
  defId: string
  hp: number
  wounded: boolean
  atkPenalty: number
}

export interface PlayerState {
  id: string
  name: string
  isBot: boolean
  seat: number
  gold: number
  vp: number
  shield: number
  maxShield: number
  deck: CardInstance[]
  hand: CardInstance[]
  discard: CardInstance[]
  flock: CardInstance[]
  commanderId: string
  attackSpent: number
  defenseSpent: number
  tempAtk: number
  tempDef: number
  guard: number
  fog: boolean
  dodge: number
  ambushCharge: boolean
  buys: number
  killsThisTurn: number
  struckThisTurn: boolean
  cardsPlayed: number
  spellsPlayed: number
  ducksPlayed: number
  steadyVp: number
  shieldDamageThisTurn: number
  dunked: boolean
  /** Attack removed at the start of this hunter's next turn. */
  nextAtkPenalty: number
  /** Extra gold added to this hunter's next buys. */
  nextBuyTax: number
}

export interface GameState {
  seed: number
  rng: number
  uid: number
  round: number
  maxRounds: number
  turnSeat: number
  phase: Phase
  players: PlayerState[]
  market: CardInstance[]
  marketDeck: CardInstance[]
  enemies: EnemyInstance[]
  enemyDeck: EnemyInstance[]
  log: string[]
  winnerIds: string[]
  bossAlive: boolean
}

export type Action =
  | { type: 'play'; playerId: string; uid: string; x?: number; y?: number; targetId?: string }
  | { type: 'fuse'; playerId: string; uidA: string; uidB: string }
  | { type: 'strike'; playerId: string; enemyUid: string; amount: number }
  | { type: 'buy'; playerId: string; marketIndex: number }
  | { type: 'advance'; playerId: string }
  | { type: 'emote'; playerId: string; emote: 'quack' }

export interface GameEvent {
  type: string
  text?: string
  playerId?: string
  cardId?: string
  enemyUid?: string
  enemyName?: string
  damage?: number
  gold?: number
  vp?: number
  x?: number
  y?: number
  seat?: number
  killed?: boolean
  remaining?: number
  bounty?: number
  emote?: string
  winnerIds?: string[]
  reason?: string
  amount?: number
  blocked?: number
  overflow?: number
  count?: number
  targetId?: string
}

export interface ApplyResult {
  ok: boolean
  error?: string
  state: GameState
  events: GameEvent[]
}

export interface BonusProfile {
  attackRemaining: number
  defenseRemaining: number
  guard: number
  fog: boolean
  dodge: number
  ambushWhileFlock: boolean
  ambushCharge: boolean
  execute: number
  opening: number
  snipeGold: number
  killGold: number
  killVp: number
  killDraw: number
  killHeal: number
  mercyDef: number
  riposte: number
  overkillMargin: number
  overkillVp: number
  bountyMinTier: number
  bountyGold: number
  killsThisTurn: number
  struckThisTurn: boolean
  shield: number
  maxShield: number
  vp: number
  gold: number
  dunked: boolean
}

export interface EnemyPublic {
  uid: string
  defId: string
  name: string
  tier: number
  hp: number
  maxHp: number
  attack: number
  bounty: number
  vp: number
  wounded: boolean
  atkPenalty: number
  flavor: string
  body: string
  accent: string
}

export interface DamagePlan {
  damage: number
  bonus: number
  killed: boolean
  /** Enemy gold. Always 0 unless this hit reduces HP to 0. */
  gold: number
  vp: number
  draw: number
  heal: number
  retaliation: number
  blocked: number
  overflow: number
  mercyApplied: number
  dodgeUsed: boolean
  ambushUsed: boolean
  shieldAfter: number
  vpLossDunk: number
  remainingHp: number
  note: string
}

export interface PublicCard {
  uid: string
  cardId: string
}

export interface PublicPlayer {
  id: string
  name: string
  seat: number
  isBot: boolean
  connected: boolean
  gold: number
  vp: number
  shield: number
  maxShield: number
  handCount: number
  deckCount: number
  discard: PublicCard[]
  flock: PublicCard[]
  attackRemaining: number
  defenseRemaining: number
  isActive: boolean
  isYou: boolean
  commanderId: string
}

export interface GameView {
  round: number
  maxRounds: number
  phase: Phase
  turnSeat: number
  activePlayerId: string
  you: PublicPlayer & {
    hand: PublicCard[]
    buys: number
    profile: BonusProfile
  }
  players: PublicPlayer[]
  market: PublicCard[]
  marketCount: number
  enemies: EnemyPublic[]
  enemyDeckCount: number
  bossLurking: boolean
  log: string[]
  winnerIds: string[]
  synergies: { id: string; label: string }[]
}

export interface LobbySeat {
  seat: number
  playerId: string | null
  name: string | null
  isBot: boolean
  ready: boolean
  connected: boolean
  isYou: boolean
  commanderId: string | null
}

export interface ClientSnap {
  rev: number
  code: string
  status: 'lobby' | 'playing'
  youId: string
  yourSeat: number
  hostId: string
  seats: LobbySeat[]
  game: GameView | null
  events: GameEvent[]
}
