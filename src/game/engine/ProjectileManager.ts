import type { Enemy, Projectile } from '../types'
import type { Engine } from './Engine'

let nextId = 1

export class ProjectileManager {
  projectiles: Projectile[] = []

  constructor(private engine: Engine) {}

  spawn(p: Omit<Projectile, 'id' | 'vx' | 'vy' | 'dead' | 'hitIds' | 'trail' | 'lastTX' | 'lastTY'> & { lastTX?: number; lastTY?: number }): Projectile {
    const proj: Projectile = {
      vx: 0, vy: 0, dead: false, hitIds: [], trail: 0,
      lastTX: p.x, lastTY: p.y,
      ...p, id: nextId++,
    }
    this.projectiles.push(proj)
    return proj
  }

  update(dt: number) {
    const eng = this.engine
    for (const p of this.projectiles) {
      if (p.dead) continue
      p.trail += dt

      // track target position (homing)
      const target = p.targetId !== null ? eng.enemyMgr.byId(p.targetId) : undefined
      if (target) { p.lastTX = target.x; p.lastTY = target.y }

      if (p.pierce > 0) {
        // straight-line piercing projectile (Ice Lance)
        p.x += p.vx * dt
        p.y += p.vy * dt
        for (const e of eng.enemyMgr.inRadius(p.x, p.y, 18)) {
          if (p.hitIds.includes(e.id)) continue
          p.hitIds.push(e.id)
          this.applyHit(p, e)
          p.pierce--
          if (p.pierce <= 0) { p.dead = true; break }
        }
        if (p.x < -40 || p.x > eng.width + 40 || p.y < -40 || p.y > eng.height + 40) p.dead = true
        continue
      }

      const dx = p.lastTX - p.x, dy = p.lastTY - p.y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < Math.max(8, p.speed * dt)) {
        this.impact(p, target)
        continue
      }
      p.vx = (dx / d) * p.speed
      p.vy = (dy / d) * p.speed
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i].dead) this.projectiles.splice(i, 1)
    }
  }

  private impact(p: Projectile, target: Enemy | undefined) {
    p.dead = true
    const eng = this.engine
    if (p.splash > 0) {
      const color = p.kind === 'cannonball' ? '#fb923c' : p.kind === 'fireball' ? '#ef4444' : '#a78bfa'
      eng.particles.explosion(p.x, p.y, p.splash, color)
      eng.audio.play('explosion')
      eng.addShake(p.splash > 50 ? 4 : 2)
      const hitList = eng.enemyMgr.inRadius(p.x, p.y, p.splash)
      for (const e of hitList) {
        // falloff: full damage at center, 55% at edge
        const dx = e.x - p.x, dy = e.y - p.y
        const f = 1 - 0.45 * Math.sqrt(dx * dx + dy * dy) / p.splash
        this.applyHit(p, e, f)
      }
    } else if (target && !target.dead) {
      this.applyHit(p, target)
    } else {
      // fizzle
      eng.particles.hit(p.x, p.y, '#94a3b8')
    }
  }

  private applyHit(p: Projectile, e: Enemy, mult = 1) {
    const eng = this.engine
    const dealt = eng.enemyMgr.damage(e, p.damage * mult, p.dmgType, p.sourceTower)
    if (p.sourceTowerId !== undefined) {
      const tw = eng.towerMgr.byId(p.sourceTowerId)
      if (tw) {
        tw.dmgDealt += dealt
        if (e.dead) tw.kills++
      }
    }

    switch (p.kind) {
      case 'ice': eng.particles.iceShards(e.x, e.y); break
      case 'poison': eng.particles.hit(e.x, e.y, '#84cc16'); break
      case 'fireball': eng.particles.fire(e.x, e.y); break
      default: eng.particles.hit(e.x, e.y, '#e2e8f0')
    }

    if (p.slow && !e.dead) {
      e.fx.slowMult = Math.min(e.fx.slowMult, p.slow.mult)
      e.fx.slowT = Math.max(e.fx.slowT, p.slow.dur)
    }
    if (p.freezeChance && !e.dead && !e.def.stunImmune && Math.random() < p.freezeChance) {
      e.fx.freezeT = Math.max(e.fx.freezeT, 1.5)
      eng.particles.iceShards(e.x, e.y)
      eng.audio.play('freeze')
      eng.stats.enemiesFrozen++
    }
    if (p.dot && !e.dead) {
      e.fx.poisonDps = Math.max(e.fx.poisonDps, p.dot.dps)
      e.fx.poisonT = p.dot.dur
      e.fx.poisonStacks = Math.min(5, e.fx.poisonStacks + 1)
    }
    if (p.burn && !e.dead) {
      e.fx.burnDps = Math.max(e.fx.burnDps, p.burn.dps)
      e.fx.burnT = Math.max(e.fx.burnT, p.burn.dur)
    }
    if (p.armorBreak && !e.dead) {
      e.fx.armorBreak = Math.max(e.fx.armorBreak, p.armorBreak)
      e.fx.armorBreakT = 5
    }
  }

  clear() { this.projectiles.length = 0 }
}
