// ─── Shared type definitions for Crystal Guardians TD ───────────────────────

export type DamageType = 'physical' | 'magic' | 'true'
export type TowerType =
  | 'archer' | 'cannon' | 'mage' | 'ice' | 'poison' | 'sniper' | 'tesla' | 'laser'
export type EnemyType =
  | 'normal' | 'fast' | 'tank' | 'flying' | 'armored' | 'ghost' | 'regen'
  | 'splitter' | 'splitterling' | 'shielded' | 'elite' | 'miniboss' | 'boss'
export type HeroId = 'angge' | 'jm' | 'stef' | 'chim' | 'pau' | 'ac'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type TargetMode = 'first' | 'strong' | 'close'
export type Screen = 'menu' | 'maps' | 'hero' | 'game' | 'achievements' | 'stats' | 'settings' | 'howto'

export interface Vec { x: number; y: number }

// ─── Enemies ────────────────────────────────────────────────────────────────
export interface EnemyDef {
  name: string
  hp: number
  speed: number          // px / s
  armor: number
  bounty: number
  livesCost: number
  size: number
  color: string
  flying?: boolean
  desc: string
  // special behaviour flags
  regen?: number         // hp / s
  splitsInto?: { type: EnemyType; count: number }
  shield?: number        // shield hp (fraction of hp)
  ghost?: boolean        // periodically phases out
  aura?: boolean         // elite speed aura
  stunImmune?: boolean
  xp: number
}

export interface StatusEffects {
  slowMult: number; slowT: number
  burnDps: number; burnT: number
  poisonDps: number; poisonT: number; poisonStacks: number
  stunT: number
  freezeT: number
  armorBreak: number; armorBreakT: number
  rootT: number
}

export interface Enemy {
  id: number
  type: EnemyType
  def: EnemyDef
  hp: number
  maxHp: number
  shield: number
  maxShield: number
  armor: number
  dist: number           // distance travelled along path
  x: number; y: number
  fx: StatusEffects
  phaseTimer: number     // ghost phasing
  phased: boolean
  shieldRegenCd: number
  auraBoost: number
  wobble: number
  dead: boolean
  reached: boolean
  bounty: number
  hitFlash: number
  spawnAnim: number      // scale-in on spawn
}

// ─── Towers ─────────────────────────────────────────────────────────────────
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

export interface TowerDef {
  rarity: Rarity
  name: string
  icon: string
  cost: number
  range: number
  fireRate: number       // shots per second
  damage: number
  dmgType: DamageType
  targetsAir: boolean
  color: string
  desc: string
  maxAbility: string     // level-5 unique ability description
  splash?: number
  slow?: { mult: number; dur: number }
  dot?: { dps: number; dur: number }     // poison
  chain?: number         // tesla chain count
  beam?: boolean         // laser
  projSpeed?: number
  crit?: { chance: number; mult: number }
}

export interface Tower {
  id: number
  type: TowerType
  def: TowerDef
  gx: number; gy: number
  x: number; y: number
  level: number          // 1..5
  cooldown: number
  angle: number
  targetId: number | null
  beamRamp: number
  kills: number
  dmgDealt: number
  invested: number
  targetMode: TargetMode
  buffT: number          // hero blessing timer
  buffMult: number
  spawnAnim: number      // place bounce-in timer
  flash: number          // muzzle flash timer
}

// ─── Projectiles ────────────────────────────────────────────────────────────
export type ProjectileKind =
  | 'arrow' | 'cannonball' | 'fireball' | 'ice' | 'poison' | 'magic' | 'spirit' | 'lance'

export interface Projectile {
  id: number
  kind: ProjectileKind
  x: number; y: number
  vx: number; vy: number
  speed: number
  targetId: number | null
  lastTX: number; lastTY: number
  damage: number
  dmgType: DamageType
  splash: number
  slow?: { mult: number; dur: number }
  dot?: { dps: number; dur: number }
  burn?: { dps: number; dur: number }
  freezeChance?: number
  armorBreak?: number
  pierce: number
  hitIds: number[]
  sourceTower?: TowerType
  sourceTowerId?: number
  dead: boolean
  trail: number
  fromHero?: boolean
}

// ─── Particles / transient FX ───────────────────────────────────────────────
export interface Particle {
  x: number; y: number; vx: number; vy: number
  life: number; maxLife: number
  size: number
  color: string
  kind: 'circle' | 'spark' | 'text' | 'ring' | 'shard'
  text?: string
  gravity?: number
  active: boolean
}

export interface BoltFX { pts: Vec[]; life: number; maxLife: number; color: string; width: number }
export interface ZoneFX {
  x: number; y: number; r: number; life: number; maxLife: number
  color: string; kind: 'whirlpool' | 'forest' | 'quake' | 'holy' | 'storm' | 'wall'
}

// ─── Maps ───────────────────────────────────────────────────────────────────
export interface MapTheme {
  grass1: string; grass2: string; path: string; pathEdge: string
  deco: string; crystal: string
}
/** Designer-authored terrain feature: blocks building and gets themed artwork,
 *  defined purely as data — no code changes needed per map. */
export interface MapFeature {
  type: 'water' | 'rocks' | 'crystals'
  tiles: [number, number][]
}

export interface MapDef {
  id: string
  name: string
  desc: string
  waypoints: [number, number][]   // grid coords
  theme: MapTheme
  unlockBestWave: number          // best wave needed on previous map (0 = free)
  features?: MapFeature[]         // unbuildable terrain metadata
}

// ─── Heroes ─────────────────────────────────────────────────────────────────
export interface HeroAbilityDef {
  name: string
  icon: string
  desc: string
  mana: number
  cd: number
  unlockLevel: number
}
export interface RelicDef { slot: string; name: string; icon: string; cost: number; desc: string }

export interface HeroDef {
  id: HeroId
  name: string           // the defender's given name (Angge, JM, ...)
  title: string          // e.g. Celestial Queen
  element: string
  role: string
  color: string
  color2: string
  portrait: string       // image path
  lore: string
  personality: string
  passiveName: string
  passiveDesc: string
  abilities: [HeroAbilityDef, HeroAbilityDef, HeroAbilityDef]
  ultimate: HeroAbilityDef
  // base stats
  hp: number; mana: number; manaRegen: number
  attackDamage: number; attackSpeed: number; range: number
  armor: number; magicResist: number; critChance: number; moveSpeed: number
  dmgType: DamageType
  voice: string[]        // placeholder voice lines
}

export interface HeroTalents { might: number; haste: number; wisdom: number; spirit: number }

// ─── Waves ──────────────────────────────────────────────────────────────────
export interface WaveGroup { type: EnemyType; count: number; interval: number; delay: number }
export interface WaveDef { groups: WaveGroup[]; hpMult: number; label: string; isBoss: boolean }

// ─── Persistence ────────────────────────────────────────────────────────────
export interface Stats {
  enemiesKilled: number
  damageDealt: number
  goldEarned: number
  playTime: number
  towersBuilt: number
  upgradesBought: number
  towersSold: number
  ultimatesCast: number
  enemiesFrozen: number
  bossesKilled: number
  gamesWon: number
  gamesLost: number
  wavesCleared: number
  towerKills: Record<string, number>
  heroWins: Record<string, number>
  mapWins: Record<string, number>
  diffWins: Record<string, number>
  highestWave: number
}

export interface Settings {
  musicVol: number
  sfxVol: number
  autoStart: boolean
  screenShake: boolean
  showFps: boolean
  showRanges: boolean
  edgeScroll: boolean
}

export interface Progress {
  bestWave: Record<string, number>   // per map
  achievements: string[]
  stats: Stats
  settings: Settings
}

export interface AchievementDef {
  id: string
  name: string
  desc: string
  icon: string
  check: (s: Stats, p: Progress) => boolean
}
