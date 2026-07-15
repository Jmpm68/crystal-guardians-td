import type { Difficulty, EnemyType, WaveDef, WaveGroup } from '../types'

export const FINAL_WAVE = 50

interface Unlock { type: EnemyType; wave: number; weight: number }
const UNLOCKS: Unlock[] = [
  { type: 'normal', wave: 1, weight: 10 },
  { type: 'fast', wave: 3, weight: 7 },
  { type: 'armored', wave: 6, weight: 6 },
  { type: 'flying', wave: 9, weight: 5 },
  { type: 'tank', wave: 11, weight: 4 },
  { type: 'ghost', wave: 13, weight: 4 },
  { type: 'regen', wave: 16, weight: 4 },
  { type: 'splitter', wave: 19, weight: 4 },
  { type: 'shielded', wave: 22, weight: 4 },
  { type: 'elite', wave: 26, weight: 3 },
]

// Deterministic pseudo-random so every run of wave N is identical.
function rng(seed: number) {
  let s = seed * 2654435761 % 4294967296
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

export const DIFFICULTY_CONFIG: Record<Difficulty, {
  label: string; desc: string; hpMult: number; goldMult: number
  startGold: number; lives: number; icon: string
}> = {
  easy: {
    label: 'Easy', icon: '🌿', hpMult: 0.8, goldMult: 1.2, startGold: 650, lives: 30,
    desc: 'Relaxed defense. Weaker enemies, extra gold, 30 lives.',
  },
  normal: {
    label: 'Normal', icon: '⚔️', hpMult: 1.0, goldMult: 1.0, startGold: 500, lives: 20,
    desc: 'The intended experience. 20 lives.',
  },
  hard: {
    label: 'Hard', icon: '💀', hpMult: 1.3, goldMult: 0.85, startGold: 420, lives: 12,
    desc: 'Brutal onslaught. Tougher enemies, tighter gold, 12 lives.',
  },
}

// HP multiplier curve — gentle early, exponential late, keeps endless scaling forever.
export function waveHpMult(wave: number): number {
  return (1 + wave * 0.09) * Math.pow(1.052, wave)
}

export function generateWave(wave: number): WaveDef {
  const rand = rng(wave + 7)
  const isBoss = wave % 10 === 0
  const isMini = wave % 10 === 5 && wave >= 15
  const groups: WaveGroup[] = []
  const hpMult = waveHpMult(wave)

  const pool = UNLOCKS.filter(u => u.wave <= wave)
  const budget = 8 + wave * 1.6 + Math.pow(wave, 1.25) * 0.4

  let remaining = budget
  let delay = 0
  const pick = (): Unlock => {
    const total = pool.reduce((a, u) => a + u.weight, 0)
    let r = rand() * total
    for (const u of pool) { r -= u.weight; if (r <= 0) return u }
    return pool[0]
  }
  const costOf: Partial<Record<EnemyType, number>> = {
    normal: 1, fast: 1.2, armored: 1.8, flying: 1.6, tank: 3.2, ghost: 2,
    regen: 2.6, splitter: 2.4, shielded: 2.4, elite: 3.6,
  }
  let guard = 0
  while (remaining > 0 && guard++ < 12) {
    const u = pick()
    const cost = costOf[u.type] ?? 1
    const count = Math.max(2, Math.min(16, Math.round(remaining * (0.35 + rand() * 0.35) / cost)))
    groups.push({
      type: u.type, count,
      interval: Math.max(0.35, 1.1 - wave * 0.012 - rand() * 0.2),
      delay,
    })
    delay += 1.2 + rand() * 1.5
    remaining -= count * cost
  }

  if (isMini) {
    groups.push({ type: 'miniboss', count: 1 + Math.floor(wave / 30), interval: 3, delay: delay + 1 })
  }
  if (isBoss) {
    groups.push({ type: 'boss', count: Math.max(1, Math.floor(wave / 25)), interval: 4, delay: delay + 2 })
  }

  const label = isBoss ? `BOSS WAVE ${wave}` : isMini ? `Wave ${wave} — Herald` : `Wave ${wave}`
  return { groups, hpMult, label, isBoss }
}

export function wavePreview(wave: number): { type: EnemyType; count: number }[] {
  const agg = new Map<EnemyType, number>()
  for (const g of generateWave(wave).groups) agg.set(g.type, (agg.get(g.type) ?? 0) + g.count)
  return [...agg.entries()].map(([type, count]) => ({ type, count }))
}

export function waveReward(wave: number): number {
  return 45 + wave * 6 + (wave % 10 === 0 ? 60 : 0)
}
