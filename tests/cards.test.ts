import { describe, expect, it } from 'vitest'
import { CARD_LIST, STARTER_IDS, abilityKey, getCard } from '../shared/cards.ts'
import { LAST_HIT_RULE } from '../shared/rules.ts'

const HABITATS = new Set(['dabbler', 'diver', 'reed', 'sky', 'fancy'])

describe('the Quackspan catalog', () => {
  it('contains exactly 100 unique cards', () => {
    expect(CARD_LIST).toHaveLength(100)
    expect(new Set(CARD_LIST.map((card) => card.id)).size).toBe(100)
    expect(new Set(CARD_LIST.map((card) => card.name)).size).toBe(100)
    expect(new Set(CARD_LIST.map((card) => card.flavor)).size).toBe(100)
    expect(new Set(CARD_LIST.map((card) => card.latin)).size).toBe(100)
    expect(new Set(CARD_LIST.map((card) => card.abilityText)).size).toBe(100)
    expect(new Set(CARD_LIST.map((card) => abilityKey(card.ability))).size).toBe(100)
  })

  it('mixes ducks and spells with valid stats', () => {
    const ducks = CARD_LIST.filter((card) => card.type === 'duck')
    const spells = CARD_LIST.filter((card) => card.type === 'spell')
    expect(ducks.length).toBeGreaterThanOrEqual(75)
    expect(ducks.length).toBeLessThanOrEqual(80)
    expect(spells.length).toBeGreaterThanOrEqual(20)
    expect(spells.length).toBeLessThanOrEqual(25)
    for (const duck of ducks) {
      expect(duck.attack).toBeGreaterThanOrEqual(0)
      expect(duck.defense).toBeGreaterThanOrEqual(0)
      expect(duck.cost).toBeGreaterThanOrEqual(0)
      expect(Number.isInteger(duck.attack)).toBe(true)
      expect(Number.isInteger(duck.defense)).toBe(true)
      expect(Number.isInteger(duck.cost)).toBe(true)
      expect(HABITATS.has(duck.habitat)).toBe(true)
      expect(duck.abilityText.length).toBeGreaterThan(10)
      expect(duck.flavor.length).toBeGreaterThan(10)
      expect(duck.art.scene).toBeTruthy()
    }
    for (const spell of spells) {
      expect(spell.attack).toBe(0)
      expect(spell.defense).toBe(0)
      expect(spell.cost).toBeGreaterThan(0)
      expect(spell.habitat).toBe('spell')
    }
  })

  it('gives every card a distinct full-bleed portrait', () => {
    const keys = CARD_LIST.map((card) =>
      [card.art.seed, card.art.scene, card.art.outfit, card.art.body, card.art.head, card.art.pattern, card.art.pose, card.art.billShape].join('|'),
    )
    expect(new Set(keys).size).toBe(100)
    const scenes = new Set(CARD_LIST.map((card) => card.art.scene))
    for (const scene of ['cosmic', 'wizard', 'pirate', 'knight', 'jazz', 'bath', 'samurai', 'mushroom', 'tea', 'storm']) {
      expect(scenes.has(scene as never)).toBe(true)
    }
  })

  it('keeps the starter ducks and states the last-hit rule', () => {
    for (const id of STARTER_IDS) expect(getCard(id).starter).toBe(true)
    expect(LAST_HIT_RULE.toLowerCase()).toContain('killing blow')
    expect(LAST_HIT_RULE.toLowerCase()).toContain('nothing')
  })
})
