import type { Difficulty, Enemy, HeroId, MapDef, TowerType } from '../types'
import { DIFFICULTY_CONFIG } from '../config/waves'
import { GRID_H, GRID_W, MAP_H, MAP_W, TILE, getMap } from '../config/maps'
import { HEROES } from '../config/heroes'
import { ACHIEVEMENTS } from '../config/achievements'
import { Path } from './utils'
import { audio } from './Audio'
import { Camera } from './Camera'
import { buildTerrain, tileKey, type TerrainData } from './Terrain'
import { ParticleSystem } from './Particles'
import { EnemyManager } from './EnemyManager'
import { TowerManager } from './TowerManager'
import { ProjectileManager } from './ProjectileManager'
import { WaveManager } from './WaveManager'
import { HeroUnit } from './Hero'
import { useStore } from '../../state/store'

/** The game engine: owns the simulation, the render loop drives it via update(). */
export class Engine {
  readonly width = MAP_W
  readonly height = MAP_H
  map: MapDef
  path: Path
  camera = new Camera()
  terrain!: TerrainData
  private buildable: boolean[] = []

  particles = new ParticleSystem()
  enemyMgr = new EnemyManager(this)
  towerMgr = new TowerManager(this)
  projMgr = new ProjectileManager(this)
  waveMgr = new WaveManager(this)
  hero: HeroUnit | null = null
  audio = audio

  difficulty: Difficulty
  diffCfg: typeof DIFFICULTY_CONFIG[Difficulty]
  gold = 0
  lives = 0
  maxLives = 0
  time = 0
  speed: 1 | 2 | 4 | 8 | 16 = 1
  paused = false
  gameOver: 'victory' | 'defeat' | null = null
  endless = false
  autoStart = false
  shake = 0
  fps = 60
  private fpsAcc = 0
  towerDamageBuff = 1
  towerBuffT = 0
  heroSpeech: { text: string; t: number } | null = null
  hoverTile: { gx: number; gy: number } | null = null
  // UI selection state (read by the renderer for range previews)
  pendingBuild: TowerType | null = null
  selectedTowerId: number | null = null
  heroSelected = false

  // session stats (merged into persistent stats on save)
  stats = {
    enemiesKilled: 0, damageDealt: 0, goldEarned: 0,
    towersBuilt: 0, upgradesBought: 0, towersSold: 0,
    ultimatesCast: 0, enemiesFrozen: 0, bossesKilled: 0,
    wavesCleared: 0, highestWave: 0,
    towerKills: {} as Record<string, number>,
  }
  private syncTimer = 0
  private saveTimer = 10
  private resultRecorded = false

  constructor(mapId: string, heroId: HeroId, difficulty: Difficulty) {
    this.map = getMap(mapId)
    this.path = new Path(this.map.waypoints)
    this.difficulty = difficulty
    this.diffCfg = DIFFICULTY_CONFIG[difficulty]
    this.gold = this.diffCfg.startGold
    this.lives = this.diffCfg.lives
    this.maxLives = this.diffCfg.lives
    this.autoStart = useStore.getState().progress.settings.autoStart

    // terrain data layer: decorations + designer features → blocked tiles
    this.terrain = buildTerrain(this.map, this.path)
    // precompute buildable grid: clear of the road AND not terrain-blocked
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const c = { x: gx * TILE + TILE / 2, y: gy * TILE + TILE / 2 }
        this.buildable[gy * GRID_W + gx] =
          this.path.distanceTo(c.x, c.y) > TILE * 0.85 &&
          !this.terrain.blocked.has(tileKey(gx, gy))
      }
    }

    // deploy the chosen hero near the middle of the path
    const def = HEROES[heroId]
    this.hero = new HeroUnit(def, this)
    const mid = this.path.at(this.path.total * 0.45)
    const off = this.findHeroSpot(mid.x, mid.y)
    this.hero.x = off.x; this.hero.y = off.y
    this.hero.targetX = off.x; this.hero.targetY = off.y
    this.hero.speak()

    const vols = useStore.getState().progress.settings
    audio.setVolumes(vols.musicVol, vols.sfxVol)
  }

  get currentHpMult() { return this.waveMgr.currentHpMult }

  private findHeroSpot(x: number, y: number) {
    for (let r = 30; r < 200; r += 20) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
        if (px > 30 && px < this.width - 30 && py > 30 && py < this.height - 30 &&
            this.path.distanceTo(px, py) > 30) {
          return { x: px, y: py }
        }
      }
    }
    return { x, y }
  }

  isBuildable(gx: number, gy: number): boolean {
    if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return false
    return this.buildable[gy * GRID_W + gx]
  }

  // ── main update, called from RAF with real dt ──
  tick(rawDt: number) {
    // fps (measured on real frame time)
    if (rawDt > 0) {
      const inst = 1 / rawDt
      this.fpsAcc = this.fpsAcc * 0.95 + inst * 0.05
      this.fps = Math.round(this.fpsAcc)
    }
    if (this.paused || this.gameOver) {
      this.syncStore()
      return
    }
    // clamp then scale by game speed; substep for stability at 4x
    const dt = Math.min(rawDt, 0.05)
    const steps = this.speed
    for (let i = 0; i < steps; i++) this.update(dt)
    this.syncTimer -= rawDt
    if (this.syncTimer <= 0) {
      this.syncTimer = 0.08
      this.syncStore()
    }
    this.saveTimer -= rawDt
    if (this.saveTimer <= 0) {
      this.saveTimer = 10
      this.persist(10)
    }
  }

  private update(dt: number) {
    this.time += dt
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 18 * dt)
    if (this.towerBuffT > 0) {
      this.towerBuffT -= dt
      if (this.towerBuffT <= 0) this.towerDamageBuff = 1
    }
    if (this.heroSpeech) {
      this.heroSpeech.t -= dt
      if (this.heroSpeech.t <= 0) this.heroSpeech = null
    }
    this.waveMgr.update(dt)
    this.enemyMgr.update(dt)
    this.towerMgr.update(dt)
    this.hero?.update(dt)
    this.projMgr.update(dt)
    this.particles.update(dt)
  }

  // ── events ──
  onKill(e: Enemy, sourceTower?: string) {
    let bounty = e.bounty
    // Pau's passive: bonus gold near the fairy
    const hero = this.hero
    if (hero && !hero.dead && hero.def.id === 'pau') {
      const dx = hero.x - e.x, dy = hero.y - e.y
      if (dx * dx + dy * dy < 170 * 170) bounty = Math.round(bounty * (1.15 + 0.01 * hero.level))
    }
    this.addGold(bounty, e.x, e.y)
    this.stats.enemiesKilled++
    if (sourceTower) this.stats.towerKills[sourceTower] = (this.stats.towerKills[sourceTower] ?? 0) + 1
    if (e.type === 'boss' || e.type === 'miniboss') {
      this.stats.bossesKilled++
      this.addShake(8)
      this.particles.explosion(e.x, e.y, 60, e.def.color)
      this.audio.play('explosion')
    } else {
      this.audio.play('death')
    }
    this.particles.burst(e.x, e.y, 8, e.def.color, 90, 3, 0.5)
    hero?.gainXp(e.def.xp)
  }

  onLeak(e: Enemy) {
    this.lives -= e.def.livesCost
    this.audio.play('leak')
    this.addShake(6)
    this.particles.text(this.path.at(this.path.total - 10).x - 20, this.path.at(this.path.total - 10).y, `-${e.def.livesCost} ❤`, '#f87171', 16)
    if (this.lives <= 0) {
      this.lives = 0
      this.defeat()
    }
  }

  onWaveCleared(wave: number) {
    const store = useStore.getState()
    const best = store.progress.bestWave[this.map.id] ?? 0
    if (wave > best) {
      store.updateProgress(p => { p.bestWave[this.map.id] = wave })
    }
  }

  addGold(amount: number, x?: number, y?: number) {
    this.gold += amount
    this.stats.goldEarned += amount
    if (x !== undefined && y !== undefined) {
      this.particles.gold(x, y, amount)
      this.audio.play('coin')
    }
  }

  recordDamage(amount: number, _sourceTower?: string) {
    this.stats.damageDealt += amount
  }

  addShake(n: number) {
    if (useStore.getState().progress.settings.screenShake) {
      this.shake = Math.min(14, this.shake + n)
    }
  }

  victory() {
    if (this.gameOver) return
    this.gameOver = 'victory'
    this.audio.play('victory')
    const store = useStore.getState()
    store.updateProgress(p => {
      p.stats.gamesWon++
      p.stats.diffWins[this.difficulty] = (p.stats.diffWins[this.difficulty] ?? 0) + 1
      p.stats.mapWins[this.map.id] = (p.stats.mapWins[this.map.id] ?? 0) + 1
      if (this.hero) p.stats.heroWins[this.hero.def.id] = (p.stats.heroWins[this.hero.def.id] ?? 0) + 1
    })
    this.resultRecorded = true
    this.persist(0)
    this.syncStore()
  }

  defeat() {
    if (this.gameOver) return
    this.gameOver = 'defeat'
    this.audio.play('defeat')
    useStore.getState().updateProgress(p => { p.stats.gamesLost++ })
    this.resultRecorded = true
    this.persist(0)
    this.syncStore()
  }

  continueEndless() {
    if (this.gameOver !== 'victory') return
    this.gameOver = null
    this.endless = true
    this.resultRecorded = false
    this.syncStore()
  }

  // ── player commands ──
  tryPlaceTower(type: TowerType, gx: number, gy: number): boolean {
    return this.towerMgr.place(type, gx, gy) !== null
  }
  startWave() { this.waveMgr.startNext() }
  setSpeed(s: 1 | 2 | 4 | 8 | 16) { this.speed = s; this.syncStore() }
  setPaused(p: boolean) { this.paused = p; this.syncStore() }
  castUltimate(): boolean {
    const ok = this.hero?.castUltimate() ?? false
    if (ok) this.syncStore()
    return ok
  }

  /** Merge session stats into persistent stats + check achievements. */
  persist(playTimeDelta: number) {
    const store = useStore.getState()
    const s = this.stats
    store.updateProgress(p => {
      const ps = p.stats
      ps.enemiesKilled += s.enemiesKilled
      ps.damageDealt += s.damageDealt
      ps.goldEarned += s.goldEarned
      ps.towersBuilt += s.towersBuilt
      ps.upgradesBought += s.upgradesBought
      ps.towersSold += s.towersSold
      ps.ultimatesCast += s.ultimatesCast
      ps.enemiesFrozen += s.enemiesFrozen
      ps.bossesKilled += s.bossesKilled
      ps.wavesCleared += s.wavesCleared
      ps.playTime += playTimeDelta
      ps.highestWave = Math.max(ps.highestWave, s.highestWave, this.waveMgr.wave)
      for (const [k, v] of Object.entries(s.towerKills)) {
        ps.towerKills[k] = (ps.towerKills[k] ?? 0) + v
      }
    })
    // zero out merged session counters
    this.stats = {
      enemiesKilled: 0, damageDealt: 0, goldEarned: 0,
      towersBuilt: 0, upgradesBought: 0, towersSold: 0,
      ultimatesCast: 0, enemiesFrozen: 0, bossesKilled: 0,
      wavesCleared: 0, highestWave: this.stats.highestWave,
      towerKills: {},
    }
    this.checkAchievements()
  }

  private checkAchievements() {
    const store = useStore.getState()
    const p = store.progress
    const newly = ACHIEVEMENTS.filter(a => !p.achievements.includes(a.id) && a.check(p.stats, p))
    if (newly.length > 0) {
      store.updateProgress(pp => { pp.achievements.push(...newly.map(a => a.id)) })
      for (const a of newly) {
        store.pushToast(a.name, a.desc, a.icon)
        this.audio.play('achievement')
      }
    }
  }

  private syncStore() {
    const h = this.hero
    useStore.setState({
      hud: {
        gold: Math.floor(this.gold),
        lives: this.lives,
        wave: this.waveMgr.wave,
        waveState: this.waveMgr.state,
        enemiesAlive: this.enemyMgr.enemies.length,
        fps: this.fps,
        time: this.time,
        speed: this.speed,
        paused: this.paused,
        gameOver: this.gameOver,
        endless: this.endless,
        heroLevel: h?.level ?? 1,
        heroXp: h?.xp ?? 0,
        heroXpNext: h ? (h.level >= 10 ? 1 : Math.round(60 * Math.pow(1.35, h.level - 1))) : 1,
        heroHp: h ? Math.max(0, Math.round(h.hp)) : 0,
        heroMaxHp: h ? Math.round(h.maxHp) : 1,
        heroMana: h ? Math.round(h.mana) : 0,
        heroMaxMana: h ? Math.round(h.maxMana) : 1,
        heroUltCd: h ? Math.max(0, h.ultCd) : 0,
        heroUltReady: h ? (!h.dead && h.ultCd <= 0 && h.mana >= h.def.ultimate.mana) : false,
        heroDead: h?.dead ?? false,
        heroRespawn: h ? Math.max(0, h.respawnT) : 0,
        talentPoints: h?.talentPoints ?? 0,
        abilityCds: h ? [...h.abilityCds] : [0, 0, 0],
        ownedRelics: h ? [...h.relics] : [],
      },
    })
  }

  destroy() {
    this.persist(0)
    this.enemyMgr.clear()
    this.towerMgr.clear()
    this.projMgr.clear()
    this.particles.clear()
  }
}
