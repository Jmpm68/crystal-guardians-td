import type { Rarity, TowerDef, TowerType } from '../types'

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#9ca3af',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#fbbf24',
}
export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary',
}

export const TOWERS: Record<TowerType, TowerDef> = {
  archer: {
    rarity: 'common',
    name: 'Archer Tower', icon: '🏹', cost: 50, range: 130, fireRate: 1.8, damage: 12,
    dmgType: 'physical', targetsAir: true, color: '#a3e635', projSpeed: 420,
    desc: 'Fast single-target arrows. Reliable early defense.',
    maxAbility: 'Twin Volley — fires two arrows per shot.',
  },
  cannon: {
    rarity: 'rare',
    name: 'Cannon Tower', icon: '💣', cost: 100, range: 115, fireRate: 0.65, damage: 26,
    dmgType: 'physical', targetsAir: false, color: '#f97316', splash: 46, projSpeed: 300,
    desc: 'Explosive splash damage. Cannot hit flying enemies.',
    maxAbility: 'Napalm Rounds — shells ignite enemies, burning them over time.',
  },
  mage: {
    rarity: 'epic',
    name: 'Mage Tower', icon: '🔮', cost: 120, range: 125, fireRate: 0.9, damage: 24,
    dmgType: 'magic', targetsAir: true, color: '#a78bfa', projSpeed: 360,
    desc: 'Arcane bolts that ignore armor completely.',
    maxAbility: 'Arcane Echo — every bolt splits toward a second enemy.',
  },
  ice: {
    rarity: 'rare',
    name: 'Ice Tower', icon: '❄️', cost: 90, range: 110, fireRate: 1.1, damage: 8,
    dmgType: 'magic', targetsAir: true, color: '#67e8f9', projSpeed: 380,
    slow: { mult: 0.55, dur: 2 },
    desc: 'Chills enemies, slowing their movement.',
    maxAbility: 'Deep Freeze — 20% chance to freeze enemies solid for 1.5s.',
  },
  poison: {
    rarity: 'common',
    name: 'Poison Tower', icon: '☠️', cost: 85, range: 115, fireRate: 1.0, damage: 6,
    dmgType: 'true', targetsAir: false, color: '#84cc16', projSpeed: 340,
    dot: { dps: 9, dur: 4 },
    desc: 'Venom vials deal stacking damage over time. Ground only.',
    maxAbility: 'Caustic Venom — poison also melts 6 armor.',
  },
  sniper: {
    rarity: 'legendary',
    name: 'Sniper Tower', icon: '🎯', cost: 150, range: 260, fireRate: 0.35, damage: 70,
    dmgType: 'physical', targetsAir: true, color: '#fbbf24',
    crit: { chance: 0.25, mult: 2.5 },
    desc: 'Enormous range, devastating single shots, 25% crits.',
    maxAbility: 'Executioner — instantly kills non-boss enemies under 15% HP.',
  },
  tesla: {
    rarity: 'epic',
    name: 'Tesla Tower', icon: '⚡', cost: 140, range: 120, fireRate: 0.8, damage: 22,
    dmgType: 'magic', targetsAir: true, color: '#38bdf8', chain: 3,
    desc: 'Lightning arcs between up to 3 enemies.',
    maxAbility: 'Superconductor — chains to 6 enemies, 30% chance to stun.',
  },
  laser: {
    rarity: 'legendary',
    name: 'Laser Tower', icon: '🔦', cost: 200, range: 140, fireRate: 0, damage: 30,
    dmgType: 'true', targetsAir: true, color: '#fb7185', beam: true,
    desc: 'Continuous beam that ramps up damage on a single target.',
    maxAbility: 'Prism Core — beam splits to a second target and ramps 50% faster.',
  },
}

export const TOWER_ORDER: TowerType[] = ['archer', 'cannon', 'mage', 'ice', 'poison', 'sniper', 'tesla', 'laser']

export const MAX_LEVEL = 5
export const SELL_RATIO = 0.7

export function upgradeCost(def: TowerDef, level: number): number {
  // cost of upgrading FROM level (1-indexed) to level+1
  return Math.round(def.cost * 0.75 * level)
}
export function statMult(level: number): number {
  return Math.pow(1.42, level - 1)
}
export function rangeMult(level: number): number {
  return 1 + 0.08 * (level - 1)
}
export function rateMult(level: number): number {
  return 1 + 0.11 * (level - 1)
}
