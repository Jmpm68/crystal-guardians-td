import type { DamageType, Enemy, EnemyType, StatusEffects } from '../types'
import { ENEMIES } from '../config/enemies'
import type { Engine } from './Engine'

let nextId = 1

function freshFx(): StatusEffects {
  return {
    slowMult: 1, slowT: 0, burnDps: 0, burnT: 0,
    poisonDps: 0, poisonT: 0, poisonStacks: 0,
    stunT: 0, freezeT: 0, armorBreak: 0, armorBreakT: 0, rootT: 0,
  }
}

export class EnemyManager {
  enemies: Enemy[] = []
  private auraTimer = 0

  constructor(private engine: Engine) {}

  spawn(type: EnemyType, hpMult: number, atDist = 0): Enemy {
    const def = ENEMIES[type]
    const hp = def.hp * hpMult * this.engine.diffCfg.hpMult
    const shield = def.shield ? hp * def.shield : 0
    const pos = this.engine.path.at(atDist)
    const e: Enemy = {
      id: nextId++, type, def,
      hp, maxHp: hp, shield, maxShield: shield,
      armor: def.armor, dist: atDist, x: pos.x, y: pos.y,
      fx: freshFx(), phaseTimer: 2 + Math.random() * 2, phased: false,
      shieldRegenCd: 0, auraBoost: 1, wobble: Math.random() * Math.PI * 2,
      dead: false, reached: false,
      bounty: Math.max(1, Math.round(def.bounty * this.engine.diffCfg.goldMult)),
      hitFlash: 0,
      spawnAnim: 0.3,
    }
    this.enemies.push(e)
    // spawn flash at the portal
    if (atDist === 0) {
      this.engine.particles.spawn({ x: e.x, y: e.y, life: 0.35, size: 16, color: '#c4b5fd', kind: 'ring' })
    }
    return e
  }

  byId(id: number | null): Enemy | undefined {
    if (id === null) return undefined
    return this.enemies.find(e => e.id === id && !e.dead)
  }

  update(dt: number) {
    const eng = this.engine
    this.auraTimer -= dt
    const refreshAura = this.auraTimer <= 0
    if (refreshAura) this.auraTimer = 0.4

    for (const e of this.enemies) {
      if (e.dead) continue
      e.wobble += dt * 6
      if (e.hitFlash > 0) e.hitFlash -= dt
      if (e.spawnAnim > 0) e.spawnAnim -= dt

      // ── status effect ticks ──
      const fx = e.fx
      if (fx.burnT > 0) {
        fx.burnT -= dt
        this.damage(e, fx.burnDps * dt, 'magic', undefined, true)
        if (Math.random() < dt * 6) eng.particles.fire(e.x, e.y)
      }
      if (fx.poisonT > 0) {
        fx.poisonT -= dt
        this.damage(e, fx.poisonDps * fx.poisonStacks * dt, 'true', undefined, true)
        if (fx.poisonT <= 0) fx.poisonStacks = 0
      }
      if (fx.slowT > 0) { fx.slowT -= dt; if (fx.slowT <= 0) fx.slowMult = 1 }
      if (fx.armorBreakT > 0) { fx.armorBreakT -= dt; if (fx.armorBreakT <= 0) fx.armorBreak = 0 }
      if (fx.stunT > 0) fx.stunT -= dt
      if (fx.freezeT > 0) fx.freezeT -= dt
      if (fx.rootT > 0) fx.rootT -= dt
      if (e.dead) continue // may have died to burn/poison

      // regen
      if (e.def.regen && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.def.regen * dt)
      }
      // shield regen (after 3s without hits)
      if (e.maxShield > 0) {
        e.shieldRegenCd -= dt
        if (e.shieldRegenCd <= 0 && e.shield < e.maxShield) {
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * 0.15 * dt)
        }
      }
      // ghost phasing: 1.2s untargetable every ~4s
      if (e.def.ghost) {
        e.phaseTimer -= dt
        if (e.phaseTimer <= 0) {
          e.phased = !e.phased
          e.phaseTimer = e.phased ? 1.2 : 3 + Math.random() * 1.5
        }
      }
      // elite aura recompute
      if (refreshAura) {
        e.auraBoost = 1
        if (!e.def.aura) {
          for (const o of this.enemies) {
            if (!o.dead && o.def.aura) {
              const dx = o.x - e.x, dy = o.y - e.y
              if (dx * dx + dy * dy < 110 * 110) { e.auraBoost = 1.25; break }
            }
          }
        }
      }

      // ── movement ──
      const held = fx.stunT > 0 || fx.freezeT > 0 || fx.rootT > 0
      if (!held) {
        // Chim's passive: trembling earth near the hero
        let heroSlow = 1
        const hero = eng.hero
        if (hero && hero.def.id === 'chim' && !hero.dead) {
          const dx = hero.x - e.x, dy = hero.y - e.y
          if (dx * dx + dy * dy < 140 * 140) heroSlow = 0.88
        }
        const speed = e.def.speed * fx.slowMult * e.auraBoost * heroSlow
        e.dist += speed * dt
        const p = eng.path.at(e.dist)
        e.x = p.x
        e.y = p.y + (e.def.flying ? Math.sin(e.wobble) * 4 - 10 : 0)
        if (e.dist >= eng.path.total) {
          e.reached = true
          e.dead = true
          eng.onLeak(e)
        }
      }
    }

    // sweep dead
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) this.enemies.splice(i, 1)
    }
  }

  /** Core damage entry point. Returns actual damage dealt. */
  damage(e: Enemy, amount: number, type: DamageType, sourceTower?: string, silent = false): number {
    if (e.dead || amount <= 0) return 0
    let dmg = amount
    if (type === 'physical') {
      const armor = Math.max(0, e.armor - e.fx.armorBreak)
      dmg = amount * (20 / (20 + armor))
    }
    // shield absorbs first
    if (e.shield > 0) {
      e.shieldRegenCd = 3
      const absorbed = Math.min(e.shield, dmg)
      e.shield -= absorbed
      dmg -= absorbed
      if (!silent) this.engine.particles.hit(e.x, e.y, '#22d3ee')
    }
    e.hp -= dmg
    e.hitFlash = 0.08
    const total = amount
    this.engine.recordDamage(total, sourceTower)
    if (!silent) this.engine.particles.damageNumber(e.x, e.y - e.def.size, dmg + (type === 'physical' ? 0 : 0))
    if (e.hp <= 0) this.kill(e, sourceTower)
    return dmg
  }

  kill(e: Enemy, sourceTower?: string) {
    if (e.dead) return
    e.dead = true
    this.engine.onKill(e, sourceTower)
    // splitter spawns children at the same path position
    if (e.def.splitsInto) {
      for (let i = 0; i < e.def.splitsInto.count; i++) {
        const child = this.spawn(e.def.splitsInto.type, this.engine.currentHpMult, Math.max(0, e.dist - i * 10))
        child.fx.slowT = 0.3
        child.fx.slowMult = 0.5
      }
    }
  }

  /** enemies within radius of (x, y), optionally including phased ghosts */
  inRadius(x: number, y: number, r: number, includePhased = false): Enemy[] {
    const r2 = r * r
    const out: Enemy[] = []
    for (const e of this.enemies) {
      if (e.dead || e.reached) continue
      if (!includePhased && e.phased) continue
      const dx = e.x - x, dy = e.y - y
      if (dx * dx + dy * dy <= r2) out.push(e)
    }
    return out
  }

  clear() { this.enemies.length = 0 }
}
