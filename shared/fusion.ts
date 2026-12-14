import { getCard } from './cards'
import { fusionByHabitats } from './mythic'
import type { Ability, Habitat } from './types'

export interface FusionOffer {
  uidA: string
  uidB: string
  mythicId: string
  name: string
}

export function needsRival(ability: Ability): boolean {
  return (
    ability.kind === 'force_discard' ||
    ability.kind === 'shield_raid' ||
    ability.kind === 'weaken' ||
    ability.kind === 'tax' ||
    ability.kind === 'clog'
  )
}

export function legalFusions(flock: { uid: string; cardId: string }[]): FusionOffer[] {
  const offers: FusionOffer[] = []
  for (let i = 0; i < flock.length; i++) {
    for (let j = i + 1; j < flock.length; j++) {
      const left = flock[i]!
      const right = flock[j]!
      const a = getCard(left.cardId)
      const b = getCard(right.cardId)
      if (a.type !== 'duck' || b.type !== 'duck') continue
      if (a.mythic || b.mythic || a.token || b.token) continue
      if (a.habitat === 'spell' || b.habitat === 'spell') continue
      const myth = fusionByHabitats(a.habitat as Habitat, b.habitat as Habitat)
      if (!myth) continue
      offers.push({ uidA: left.uid, uidB: right.uid, mythicId: myth.id, name: myth.name })
    }
  }
  return offers
}

export function bestFusion(flock: { uid: string; cardId: string }[]): FusionOffer | null {
  const offers = legalFusions(flock)
  if (offers.length === 0) return null
  offers.sort((a, b) => {
    const da = getCard(a.mythicId)
    const db = getCard(b.mythicId)
    return db.attack + db.defense - (da.attack + da.defense)
  })
  return offers[0]!
}
