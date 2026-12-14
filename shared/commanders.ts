import type { Outfit, Scene } from './types'

export interface CommanderDef {
  id: string
  name: string
  latin: string
  flavor: string
  passive: string
  blurb: string
  scene: Scene
  outfit: Outfit
  body: string
  head: string
  bill: string
  wing: string
  belly: string
  accent: string
}

export const COMMANDERS: CommanderDef[] = [
  {
    id: 'goldbeak',
    name: 'Goldbeak',
    latin: 'Anas praedo',
    flavor: 'A pirate who invoices the killing blow and nothing less.',
    passive: 'Plunder: killing blows pay +2 gold. Chip damage still pays nothing.',
    blurb: '+2 gold on every killing blow',
    scene: 'pirate',
    outfit: 'pirate',
    body: '#f4f1e6',
    head: '#1c1c1c',
    bill: '#e7b423',
    wing: '#c4473a',
    belly: '#fff8e8',
    accent: '#e7b423',
  },
  {
    id: 'bulwark',
    name: 'Bulwark Hen',
    latin: 'Anas murus',
    flavor: 'She wears the pond like armor and expects the flock to do the same.',
    passive: 'Down Wall: your flock has +2 Defense, and you begin with +4 pond shield.',
    blurb: '+2 Defense and +4 starting shield',
    scene: 'knight',
    outfit: 'knight',
    body: '#d5dbe2',
    head: '#8a939e',
    bill: '#e7b423',
    wing: '#4c5a68',
    belly: '#f4f7fb',
    accent: '#c4492a',
  },
  {
    id: 'hexbill',
    name: 'Hexbill',
    latin: 'Anas magus',
    flavor: 'The first spell of the turn is a drumroll for every duck behind it.',
    passive: 'Cantrip Quack: the first spell you play each turn gives +2 Attack.',
    blurb: 'First spell each turn grants +2 Attack',
    scene: 'wizard',
    outfit: 'wizard',
    body: '#3a2a68',
    head: '#241848',
    bill: '#f2d15a',
    wing: '#6a4aa0',
    belly: '#d8c8f0',
    accent: '#f2d15a',
  },
  {
    id: 'bargain',
    name: 'Bargain Drake',
    latin: 'Anas mercator',
    flavor: 'Pours the tea, then quietly crosses a coin off the bill.',
    passive: 'Market Eye: every recruit costs 1 less gold (minimum 0).',
    blurb: 'Market cards cost 1 less gold',
    scene: 'tea',
    outfit: 'scarf',
    body: '#c4a878',
    head: '#8a6848',
    bill: '#e09030',
    wing: '#a89060',
    belly: '#f6e7c4',
    accent: '#c45a6a',
  },
  {
    id: 'scout',
    name: 'Scout of the Gale',
    latin: 'Anas nuntia',
    flavor: 'Big wings kick up a letter from the next card in the deck.',
    passive: 'Big Wings: when you play a duck with 3 or more Attack, draw 1.',
    blurb: 'Ducks with 3+ Attack draw a card',
    scene: 'storm',
    outfit: 'goggles',
    body: '#e8e4dc',
    head: '#4a4038',
    bill: '#f0a23a',
    wing: '#5a6a78',
    belly: '#f7f4ea',
    accent: '#f4f0c8',
  },
  {
    id: 'splash',
    name: 'Splash Captain',
    latin: 'Anas unda',
    flavor: 'Every honest strike throws a wake at whoever else is in the pond.',
    passive: 'Wake: your strikes splash 1 damage to each other enemy. A splash kill still pays the full bounty, and a splash that only wounds pays nothing.',
    blurb: 'Strikes splash 1 onto other enemies',
    scene: 'coast',
    outfit: 'pirate',
    body: '#2f6a8a',
    head: '#1d4c68',
    bill: '#f0c14a',
    wing: '#16384a',
    belly: '#d5eef5',
    accent: '#f08a3c',
  },
  {
    id: 'nestegg',
    name: 'Nestegg',
    latin: 'Anas thesaurus',
    flavor: 'Arrives already a little rich and a little legendary.',
    passive: 'Head Start: begin the season with 3 gold and 1 Golden Egg.',
    blurb: 'Start with 3 gold and 1 Golden Egg',
    scene: 'royal',
    outfit: 'crown',
    body: '#f0d060',
    head: '#e8c048',
    bill: '#c47a28',
    wing: '#f7f1de',
    belly: '#fff6d4',
    accent: '#e7b423',
  },
  {
    id: 'reedwarden',
    name: 'Reedwarden',
    latin: 'Anas custos',
    flavor: 'A quiet bow, and the next claw arrives one size smaller.',
    passive: 'Still Bank: retaliation against you is reduced by 1.',
    blurb: 'Retaliation against you is reduced by 1',
    scene: 'samurai',
    outfit: 'samurai',
    body: '#6a7c88',
    head: '#243048',
    bill: '#e0b070',
    wing: '#3a4554',
    belly: '#d5dde4',
    accent: '#c4492a',
  },
  {
    id: 'finisher',
    name: 'Finisher',
    latin: 'Anas terminus',
    flavor: 'Has no interest in a fair fight and every interest in a wounded one.',
    passive: 'Coup de Quack: your strikes deal +2 damage to wounded enemies. That bonus still pays gold only if it kills.',
    blurb: '+2 strike damage against wounded enemies',
    scene: 'night',
    outfit: 'none',
    body: '#2a2a32',
    head: '#14141c',
    bill: '#e07040',
    wing: '#3a3048',
    belly: '#8a8090',
    accent: '#e7b423',
  },
  {
    id: 'broodmother',
    name: 'Broodmother',
    latin: 'Anas nidi',
    flavor: 'The picnic blanket is bigger when she is the one calling the flock.',
    passive: 'Full Nest: draw 6 cards at the start of each turn, and your opening hand is 6.',
    blurb: 'Draw 6 cards at the start of each turn',
    scene: 'picnic',
    outfit: 'scarf',
    body: '#f2c84b',
    head: '#e8b040',
    bill: '#e07030',
    wing: '#f7e7a0',
    belly: '#fff4c4',
    accent: '#d4534a',
  },
]

const BY_ID = new Map(COMMANDERS.map((commander) => [commander.id, commander]))

export function getCommander(id: string | undefined): CommanderDef {
  return BY_ID.get(id ?? '') ?? COMMANDERS.find((commander) => commander.id === 'reedwarden')!
}

export function pickFreshCommander(taken: Iterable<string | null | undefined>): string {
  const used = new Set(taken)
  return COMMANDERS.find((commander) => !used.has(commander.id))?.id ?? 'reedwarden'
}
