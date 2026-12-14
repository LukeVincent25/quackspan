/** Serializable LCG. Same seed always yields the same pond. */
export function lcg(seed: number): { seed: number; value: number } {
  const next = (Math.imul(1664525, seed >>> 0) + 1013904223) >>> 0
  return { seed: next, value: next / 4294967296 }
}

export function shuffle<T>(items: readonly T[], seed: number): { items: T[]; seed: number } {
  const arr = [...items]
  let s = seed >>> 0 || 1
  for (let i = arr.length - 1; i > 0; i--) {
    const roll = lcg(s)
    s = roll.seed
    const j = Math.floor(roll.value * (i + 1))
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return { items: arr, seed: s }
}
