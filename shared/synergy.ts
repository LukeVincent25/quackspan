import { getCard } from './cards'
import type { Habitat } from './types'

export interface HabitatCounts {
  dabbler: number
  diver: number
  reed: number
  sky: number
  fancy: number
}

const EMPTY = (): HabitatCounts => ({ dabbler: 0, diver: 0, reed: 0, sky: 0, fancy: 0 })

export function habitatCounts(flock: { cardId: string }[]): HabitatCounts {
  const counts = EMPTY()
  for (const card of flock) {
    const habitat = getCard(card.cardId).habitat
    if (habitat === 'spell') continue
    counts[habitat] += 1
  }
  return counts
}

/** Flock-wide bonus, added once, so a pair cheers the pond without doubling every duck. */
export function flockWideSynergy(counts: HabitatCounts): { atk: number; def: number } {
  let atk = 0
  let def = 0
  if (counts.dabbler >= 2) atk += counts.dabbler - 1
  if (counts.dabbler >= 3) atk += 2
  if (counts.diver >= 2) def += counts.diver - 1
  if (counts.diver >= 3) def += 2
  if (counts.reed >= 2) def += 1
  if (counts.reed >= 3) atk += 1
  if (counts.fancy >= 2) atk += 1
  if (counts.fancy >= 3) atk += 1
  if (counts.sky >= 2) atk += 1
  return { atk, def }
}

export function synergyGuard(counts: HabitatCounts): number {
  return counts.diver >= 2 ? counts.diver - 1 : 0
}

export function synergyAmbush(counts: HabitatCounts): boolean {
  return counts.reed >= 2
}

export function synergyLabels(flock: { cardId: string }[]): { id: string; label: string }[] {
  const counts = habitatCounts(flock)
  const labels: { id: string; label: string }[] = []
  if (counts.dabbler >= 3) labels.push({ id: 'dabbler', label: '+2 Dabbler Swarm!' })
  else if (counts.dabbler >= 2) labels.push({ id: 'dabbler', label: `+${counts.dabbler - 1} Dabbler Flock Synergy!` })
  if (counts.diver >= 2) labels.push({ id: 'diver', label: `+${counts.diver - 1} Diver Dive Synergy!` })
  if (counts.reed >= 2) labels.push({ id: 'reed', label: 'Reedbed Ambush!' })
  if (counts.fancy >= 3) labels.push({ id: 'fancy', label: 'Fancy Court — gold & egg!' })
  else if (counts.fancy >= 2) labels.push({ id: 'fancy', label: '+1 Fancy Gold Synergy!' })
  if (counts.sky >= 2) labels.push({ id: 'sky', label: 'Sky Spellweave!' })
  return labels
}

export function synergyHeadline(habitat: Habitat, count: number): string | null {
  if (count < 2) return null
  if (habitat === 'dabbler') return count >= 3 ? '+2 Dabbler Swarm!' : `+${count - 1} Dabbler Flock Synergy!`
  if (habitat === 'diver') return `+${count - 1} Diver Dive Synergy!`
  if (habitat === 'reed') return 'Reedbed Ambush!'
  if (habitat === 'fancy') return count >= 3 ? 'Fancy Court — gold & egg!' : '+1 Fancy Gold Synergy!'
  if (habitat === 'sky') return 'Sky Spellweave!'
  return null
}
