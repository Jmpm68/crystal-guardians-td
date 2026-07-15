import type { HeroDef, HeroId, RelicDef } from '../types'

// The six canonical hero defenders of Crystal Guardians, faithful to the
// provided reference portraits. Their names, elements and color identities
// are preserved throughout the game.
export const HEROES: Record<HeroId, HeroDef> = {
  angge: {
    id: 'angge', name: 'Angge', title: 'Celestial Queen',
    element: 'Light / Holy', role: 'Support • Healer • Buffer',
    color: '#fde68a', color2: '#fffbeb', portrait: 'heroes/angge.jpg',
    lore: 'Sovereign of the floating sanctum of Aurelia, Angge descended from the golden clouds when the Shadow Legion first darkened the realm. Her radiant crown channels the light of every dawn that has ever been.',
    personality: 'Serene, compassionate and unshakeably graceful — she leads with warmth rather than command.',
    passiveName: 'Grace of Dawn',
    passiveDesc: 'Towers near Angge attack 12% faster (+1% per level).',
    abilities: [
      { name: 'Healing Light', icon: '✨', desc: 'Restores 1 life to the kingdom.', mana: 55, cd: 22, unlockLevel: 1 },
      { name: 'Blessing', icon: '🕊️', desc: 'Blesses nearby towers with +40% damage for 6s.', mana: 40, cd: 14, unlockLevel: 3 },
      { name: 'Radiant Smite', icon: '🌟', desc: 'Holy light sears enemies around a foe for heavy magic damage.', mana: 35, cd: 8, unlockLevel: 5 },
    ],
    ultimate: { name: "Heaven's Judgment", icon: '☀️', desc: 'Pillars of heavenly light strike ALL enemies and restore 3 lives.', mana: 100, cd: 60, unlockLevel: 1 },
    hp: 520, mana: 120, manaRegen: 6, attackDamage: 18, attackSpeed: 1.0, range: 150,
    armor: 8, magicResist: 20, critChance: 0.05, moveSpeed: 70, dmgType: 'magic',
    voice: ['The dawn protects us.', 'By the light of Aurelia!', 'Stand together, defenders.'],
  },
  jm: {
    id: 'jm', name: 'JM', title: 'Infernal Lord',
    element: 'Fire / Infernal', role: 'DPS • Area Damage',
    color: '#f87171', color2: '#7f1d1d', portrait: 'heroes/jm.jpg',
    lore: 'Forged in the molten throne-halls of the Ember Deep, JM bound an infernal crystal to his own heart. He walks the battlefield wreathed in cinders, an army-breaking storm of flame.',
    personality: 'Brooding and intense, with a slow-burning temper — but fiercely loyal to the realm he swore to defend.',
    passiveName: 'Cinder Heart',
    passiveDesc: 'His attacks ignite enemies, burning them for 4s.',
    abilities: [
      { name: 'Fireball', icon: '🔥', desc: 'Hurls an explosive fireball dealing splash damage.', mana: 30, cd: 6, unlockLevel: 1 },
      { name: 'Meteor Shower', icon: '☄️', desc: 'Meteors rain across the path, blasting random enemies.', mana: 55, cd: 16, unlockLevel: 3 },
      { name: 'Lava Explosion', icon: '🌋', desc: 'The ground erupts around JM, scorching all nearby foes.', mana: 45, cd: 12, unlockLevel: 5 },
    ],
    ultimate: { name: 'Volcanic Eruption', icon: '🐉', desc: 'An infernal dragon of magma sweeps the field — massive damage and burn to all enemies.', mana: 100, cd: 65, unlockLevel: 1 },
    hp: 640, mana: 110, manaRegen: 5, attackDamage: 34, attackSpeed: 0.9, range: 135,
    armor: 14, magicResist: 10, critChance: 0.1, moveSpeed: 65, dmgType: 'magic',
    voice: ['Burn with me.', 'The Ember Deep answers!', 'Ashes... only ashes remain.'],
  },
  stef: {
    id: 'stef', name: 'Stef', title: 'Water Guardian',
    element: 'Water', role: 'Mage • Crowd Control',
    color: '#38bdf8', color2: '#065f46', portrait: 'heroes/stef.jpg',
    lore: 'Keeper of the Emerald Falls, Stef commands the memory of every river. The sphere of living water she carries is said to hold the tide of an entire ocean, waiting to be released.',
    personality: 'Calm and perceptive as still water — until the storm within her is provoked.',
    passiveName: 'Tidal Touch',
    passiveDesc: 'Her attacks slow enemies by 30% for 2s.',
    abilities: [
      { name: 'Water Blast', icon: '💧', desc: 'A pressurized torrent smashes a single enemy.', mana: 25, cd: 5, unlockLevel: 1 },
      { name: 'Tsunami', icon: '🌊', desc: 'A wave crashes down the path, damaging and slowing all enemies.', mana: 60, cd: 18, unlockLevel: 3 },
      { name: 'Flash Freeze', icon: '🧊', desc: 'Freezes enemies around a target solid for 2s.', mana: 45, cd: 13, unlockLevel: 5 },
    ],
    ultimate: { name: 'Grand Whirlpool', icon: '🌀', desc: 'A giant whirlpool traps enemies in its heart, holding and crushing them for 4s.', mana: 100, cd: 60, unlockLevel: 1 },
    hp: 500, mana: 140, manaRegen: 7, attackDamage: 24, attackSpeed: 1.0, range: 145,
    armor: 8, magicResist: 18, critChance: 0.05, moveSpeed: 68, dmgType: 'magic',
    voice: ['The tide turns.', 'Flow, and be swept away.', 'Emerald Falls, lend me strength!'],
  },
  chim: {
    id: 'chim', name: 'Chim', title: 'Earth Guardian',
    element: 'Earth', role: 'Tank • Defender',
    color: '#a3e635', color2: '#78350f', portrait: 'heroes/chim.jpg',
    lore: 'Raised among the singing crystal canyons, Chim wears armor grown — not forged — from living stone. The green crystals on his shoulders hum with the heartbeat of the mountain itself.',
    personality: 'Cheerful, steadfast and immovable — the smiling wall upon which the Legion breaks.',
    passiveName: 'Crystal Bulwark',
    passiveDesc: 'Enemies near Chim are slowed 12% by trembling earth.',
    abilities: [
      { name: 'Crystal Spike', icon: '💎', desc: 'A jagged crystal erupts beneath an enemy for heavy damage.', mana: 30, cd: 6, unlockLevel: 1 },
      { name: 'Stone Wall', icon: '🧱', desc: 'Raises a wall of rock, stunning and blocking nearby enemies for 2.5s.', mana: 50, cd: 15, unlockLevel: 3 },
      { name: 'Earthquake', icon: '⛰️', desc: 'The ground shatters — area damage and armor break.', mana: 55, cd: 14, unlockLevel: 5 },
    ],
    ultimate: { name: 'Crystal Pillars', icon: '🗿', desc: 'Massive crystal pillars erupt across the battlefield, stunning and impaling all enemies.', mana: 100, cd: 65, unlockLevel: 1 },
    hp: 900, mana: 100, manaRegen: 5, attackDamage: 28, attackSpeed: 0.75, range: 110,
    armor: 25, magicResist: 15, critChance: 0.05, moveSpeed: 55, dmgType: 'physical',
    voice: ['Solid as the mountain!', 'The earth remembers.', 'You shall not pass my wall!'],
  },
  pau: {
    id: 'pau', name: 'Pau', title: 'Forest Fairy',
    element: 'Nature', role: 'Support • Utility',
    color: '#86efac', color2: '#facc15', portrait: 'heroes/pau.jpg',
    lore: 'Warden of the lantern-lit village of Everbloom, Pau carries the last seed of the World Tree. Wherever she dances, golden fireflies follow — and the forest quietly grows back.',
    personality: 'Warm, bubbly and mischievous, with a laugh that makes even old trees lean closer.',
    passiveName: 'Golden Harvest',
    passiveDesc: 'Enemies slain near Pau grant 15% extra gold (+1%/level).',
    abilities: [
      { name: 'Forest Spirits', icon: '🧚', desc: 'Summons darting spirits that strike several enemies.', mana: 30, cd: 7, unlockLevel: 1 },
      { name: 'Entangling Roots', icon: '🌿', desc: 'Roots burst from the soil, rooting enemies in place for 2.5s.', mana: 45, cd: 13, unlockLevel: 3 },
      { name: 'Bloom', icon: '🌼', desc: 'A burst of pollen grants a surge of bonus gold.', mana: 55, cd: 20, unlockLevel: 5 },
    ],
    ultimate: { name: 'Enchanted Forest', icon: '🌳', desc: 'The battlefield blooms — enemies are weakened and slowed while all towers gain +50% damage for 8s.', mana: 100, cd: 70, unlockLevel: 1 },
    hp: 460, mana: 130, manaRegen: 7, attackDamage: 16, attackSpeed: 1.2, range: 140,
    armor: 6, magicResist: 16, critChance: 0.08, moveSpeed: 80, dmgType: 'magic',
    voice: ['The forest is watching~', 'Grow, little seedlings!', 'Nature always wins.'],
  },
  ac: {
    id: 'ac', name: 'AC', title: 'Storm Knight',
    element: 'Lightning / Ice', role: 'Assassin • Burst Damage',
    color: '#7dd3fc', color2: '#e2e8f0', portrait: 'heroes/ac.jpg',
    lore: 'First blade of the Storm Kingdom of Encantia, AC was knighted atop a thundercloud with a sword of frozen lightning. He arrives where the storm is loudest — and leaves silence behind.',
    personality: 'Noble, disciplined and quietly confident, with a knight’s code as unbending as winter steel.',
    passiveName: 'Static Blade',
    passiveDesc: 'His strikes arc small chain lightning to a nearby enemy.',
    abilities: [
      { name: 'Lightning Dash', icon: '💨', desc: 'Dashes through the line, shocking every enemy in his path.', mana: 30, cd: 7, unlockLevel: 1 },
      { name: 'Thunder Strike', icon: '⚡', desc: 'Calls a thunderbolt onto a foe — huge damage and a brief stun.', mana: 40, cd: 10, unlockLevel: 3 },
      { name: 'Ice Lance', icon: '🏒', desc: 'A piercing lance of ice skewers and slows enemies in a line.', mana: 35, cd: 9, unlockLevel: 5 },
    ],
    ultimate: { name: 'Tempest of Encantia', icon: '🌩️', desc: 'A devastating storm hammers the battlefield with dozens of lightning strikes.', mana: 100, cd: 60, unlockLevel: 1 },
    hp: 560, mana: 115, manaRegen: 6, attackDamage: 30, attackSpeed: 1.3, range: 125,
    armor: 12, magicResist: 12, critChance: 0.25, moveSpeed: 85, dmgType: 'physical',
    voice: ['The storm rides with me.', 'For Encantia!', 'Thunder never misses.'],
  },
}

// Alphabetized by the defenders' names: AC, Angge, Chim, JM, Pau, Stef
export const HERO_ORDER: HeroId[] = ['ac', 'angge', 'chim', 'jm', 'pau', 'stef']

// Equipment relics purchasable in-battle (weapon / armor / artifact slots)
export const RELICS: RelicDef[] = [
  { slot: 'Weapon', name: 'Guardian Blade', icon: '🗡️', cost: 250, desc: '+40% hero attack damage.' },
  { slot: 'Armor', name: 'Crystal Aegis', icon: '🛡️', cost: 200, desc: '+30% max HP, +10 armor.' },
  { slot: 'Accessory', name: 'Swift Band', icon: '💍', cost: 200, desc: '+25% attack speed.' },
  { slot: 'Artifact', name: 'Mana Prism', icon: '🔷', cost: 220, desc: '+60% mana regeneration.' },
  { slot: 'Relic', name: 'Ancient Sigil', icon: '📿', cost: 300, desc: '+25% ability power & +15% range.' },
]

export const TALENTS = [
  { key: 'might', name: 'Might', icon: '⚔️', desc: '+8% attack damage per point' },
  { key: 'haste', name: 'Haste', icon: '🌀', desc: '+6% attack speed per point' },
  { key: 'wisdom', name: 'Wisdom', icon: '📖', desc: '+10% ability power per point' },
  { key: 'spirit', name: 'Spirit', icon: '💠', desc: '+12% mana regen per point' },
] as const

export function heroXpForLevel(level: number): number {
  return Math.round(60 * Math.pow(1.35, level - 1))
}
export const HERO_MAX_LEVEL = 10
