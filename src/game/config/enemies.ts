import type { EnemyDef, EnemyType } from '../types'

// 13 enemy archetypes (12 requested + splitterling child)
export const ENEMIES: Record<EnemyType, EnemyDef> = {
  normal: {
    name: 'Shade Grunt', hp: 42, speed: 55, armor: 0, bounty: 6, livesCost: 1,
    size: 11, color: '#8b5cf6', xp: 8,
    desc: 'A basic minion of the Shadow Legion.',
  },
  fast: {
    name: 'Dusk Runner', hp: 28, speed: 105, armor: 0, bounty: 7, livesCost: 1,
    size: 9, color: '#f472b6', xp: 9,
    desc: 'Fragile but blisteringly quick.',
  },
  tank: {
    name: 'Void Brute', hp: 260, speed: 32, armor: 4, bounty: 18, livesCost: 2,
    size: 16, color: '#64748b', xp: 22,
    desc: 'A slow mountain of shadow-flesh.',
  },
  flying: {
    name: 'Night Wraith', hp: 55, speed: 78, armor: 0, bounty: 10, livesCost: 1,
    size: 10, color: '#38bdf8', flying: true, xp: 12,
    desc: 'Flies over the path. Cannons and Poison cannot hit it.',
  },
  armored: {
    name: 'Iron Husk', hp: 95, speed: 44, armor: 12, bounty: 12, livesCost: 1,
    size: 12, color: '#a8a29e', xp: 14,
    desc: 'Heavy plating shrugs off physical damage. Magic ignores armor.',
  },
  ghost: {
    name: 'Phantom', hp: 70, speed: 62, armor: 0, bounty: 12, livesCost: 1,
    size: 11, color: '#c4b5fd', ghost: true, xp: 14,
    desc: 'Periodically phases out and cannot be targeted.',
  },
  regen: {
    name: 'Troll Regrower', hp: 150, speed: 46, armor: 2, bounty: 15, livesCost: 1,
    size: 13, color: '#4ade80', regen: 9, xp: 16,
    desc: 'Rapidly regenerates health. Burn and poison counter it.',
  },
  splitter: {
    name: 'Gel Colossus', hp: 110, speed: 48, armor: 0, bounty: 12, livesCost: 2,
    size: 14, color: '#fb923c', splitsInto: { type: 'splitterling', count: 2 }, xp: 14,
    desc: 'Splits into two Gel Spawn when destroyed.',
  },
  splitterling: {
    name: 'Gel Spawn', hp: 40, speed: 70, armor: 0, bounty: 4, livesCost: 1,
    size: 8, color: '#fdba74', xp: 5,
    desc: 'A fragment of a Gel Colossus.',
  },
  shielded: {
    name: 'Aegis Sentinel', hp: 100, speed: 42, armor: 3, bounty: 15, livesCost: 1,
    size: 13, color: '#22d3ee', shield: 0.8, xp: 16,
    desc: 'Carries a regenerating energy shield.',
  },
  elite: {
    name: 'Legion Elite', hp: 210, speed: 52, armor: 6, bounty: 24, livesCost: 2,
    size: 14, color: '#facc15', aura: true, xp: 26,
    desc: 'Battle standard hastens all nearby enemies.',
  },
  miniboss: {
    name: 'Shadow Herald', hp: 900, speed: 34, armor: 8, bounty: 70, livesCost: 3,
    size: 19, color: '#e879f9', stunImmune: true, regen: 6, xp: 90,
    desc: 'A champion of the Legion. Immune to stun.',
  },
  boss: {
    name: 'Umbral Tyrant', hp: 2600, speed: 26, armor: 12, bounty: 220, livesCost: 5,
    size: 24, color: '#ef4444', stunImmune: true, shield: 0.3, xp: 260,
    desc: 'A dreaded warlord of the Shadow Legion. Immune to stun, shielded.',
  },
}
