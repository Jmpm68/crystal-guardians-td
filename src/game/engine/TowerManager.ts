import type { Enemy, TargetMode, Tower, TowerType } from '../types'
import { MAX_LEVEL, SELL_RATIO, TOWERS, rangeMult, rateMult, statMult, upgradeCost } from '../config/towers'
import { TILE } from '../config/maps'
import type { Engine } from './Engine'

let nextId = 1

export class TowerManager {
  towers: Tower[] = []

  constructor(private engine: Engine) {}

  towerAt(gx: number, gy: number): Tower | undefined {
    return this.towers.find(t => t.gx === gx && t.gy === gy)
  }
  byId(id: number): Tower | undefined {
    return this.towers.find(t => t.id === id)
  }

  place(type: TowerType, gx: number, gy: number): Tower | null {
    const eng = this.engine
    const def = TOWERS[type]
    if (eng.gold < def.cost) return null
    if (!eng.isBuildable(gx, gy) || this.towerAt(gx, gy)) return null
    eng.gold -= def.cost
    const t: Tower = {
      id: nextId++, type, def, gx, gy,
      x: gx * TILE + TILE / 2, y: gy * TILE + TILE / 2,
      level: 1, cooldown: 0, angle: -Math.PI / 2, targetId: null,
      beamRamp: 1, kills: 0, dmgDealt: 0, invested: def.cost,
      targetMode: type === 'sniper' ? 'strong' : 'first',
      buffT: 0, buffMult: 1,
      spawnAnim: 0.35, flash: 0,
    }
    this.towers.push(t)
    eng.stats.towersBuilt++
    eng.audio.play('build')
    eng.particles.burst(t.x, t.y, 10, def.color, 80, 3, 0.5)
    return t
  }

  upgrade(t: Tower): boolean {
    const eng = this.engine
    if (t.level >= MAX_LEVEL) return false
    const cost = upgradeCost(t.def, t.level)
    if (eng.gold < cost) return false
    eng.gold -= cost
    t.level++
    t.invested += cost
    eng.stats.upgradesBought++
    eng.audio.play('upgrade')
    eng.particles.burst(t.x, t.y, 14, '#fde68a', 100, 3, 0.6, 'spark')
    if (t.level === MAX_LEVEL) {
      eng.particles.text(t.x, t.y - 24, t.def.maxAbility.split('—')[0].trim() + '!', '#fde68a', 14)
    }
    return true
  }

  sell(t: Tower) {
    const eng = this.engine
    const refund = Math.round(t.invested * SELL_RATIO)
    eng.gold += refund
    eng.stats.towersSold++
    eng.audio.play('sell')
    eng.particles.gold(t.x, t.y, refund)
    this.towers.splice(this.towers.indexOf(t), 1)
  }

  range(t: Tower): number { return t.def.range * rangeMult(t.level) }
  damage(t: Tower): number { return t.def.damage * statMult(t.level) * t.buffMult * this.engine.towerDamageBuff }
  fireInterval(t: Tower): number {
    let rate = t.def.fireRate * rateMult(t.level)
    // Angge's passive: nearby towers attack faster
    const hero = this.engine.hero
    if (hero && !hero.dead && hero.def.id === 'angge') {
      const dx = hero.x - t.x, dy = hero.y - t.y
      if (dx * dx + dy * dy < 160 * 160) rate *= 1.12 + 0.01 * hero.level
    }
    return 1 / rate
  }

  private pickTarget(t: Tower, candidates: Enemy[]): Enemy | null {
    if (candidates.length === 0) return null
    switch (t.targetMode) {
      case 'strong': return candidates.reduce((a, b) => (a.hp + a.shield > b.hp + b.shield ? a : b))
      case 'close': {
        let best = candidates[0], bd = Infinity
        for (const e of candidates) {
          const dx = e.x - t.x, dy = e.y - t.y
          const d = dx * dx + dy * dy
          if (d < bd) { bd = d; best = e }
        }
        return best
      }
      default: return candidates.reduce((a, b) => (a.dist > b.dist ? a : b)) // first
    }
  }

  update(dt: number) {
    const eng = this.engine
    for (const t of this.towers) {
      if (t.buffT > 0) { t.buffT -= dt; if (t.buffT <= 0) t.buffMult = 1 }
      if (t.spawnAnim > 0) t.spawnAnim -= dt
      if (t.flash > 0) t.flash -= dt
      t.cooldown -= dt

      const range = this.range(t)
      const candidates = eng.enemyMgr.inRadius(t.x, t.y, range)
        .filter(e => t.def.targetsAir || !e.def.flying)

      // ── laser: continuous beam ──
      if (t.def.beam) {
        let target = eng.enemyMgr.byId(t.targetId)
        if (!target || target.dead || target.phased ||
            (target.x - t.x) ** 2 + (target.y - t.y) ** 2 > range * range) {
          target = this.pickTarget(t, candidates) ?? undefined
          t.targetId = target?.id ?? null
          t.beamRamp = 1
        }
        if (target) {
          t.angle = Math.atan2(target.y - t.y, target.x - t.x)
          const maxRamp = t.level >= MAX_LEVEL ? 4 : 3
          const rampSpeed = t.level >= MAX_LEVEL ? 0.9 : 0.6
          t.beamRamp = Math.min(maxRamp, t.beamRamp + rampSpeed * dt)
          const dps = this.damage(t) * t.beamRamp
          const dealt = eng.enemyMgr.damage(target, dps * dt, t.def.dmgType, t.type, true)
          t.dmgDealt += dealt
          if (Math.random() < dt * 8) eng.particles.hit(target.x, target.y, '#fb7185')
          if (Math.random() < dt * 2) eng.audio.play('laser')
          // Prism Core: split beam
          if (t.level >= MAX_LEVEL) {
            const second = candidates.find(e => e.id !== target!.id)
            if (second) {
              eng.enemyMgr.damage(second, dps * 0.6 * dt, t.def.dmgType, t.type, true)
            }
          }
        }
        continue
      }

      if (t.cooldown > 0) continue
      const target = this.pickTarget(t, candidates)
      if (!target) continue
      t.angle = Math.atan2(target.y - t.y, target.x - t.x)
      t.cooldown = this.fireInterval(t)
      this.fire(t, target, candidates)
    }
  }

  private fire(t: Tower, target: Enemy, candidates: Enemy[]) {
    const eng = this.engine
    const dmg = this.damage(t)
    const maxed = t.level >= MAX_LEVEL
    t.flash = 0.08

    switch (t.type) {
      case 'archer': {
        eng.audio.play('shoot')
        const shots = maxed ? 2 : 1
        for (let i = 0; i < shots; i++) {
          const tgt = i === 0 ? target : (candidates[1] ?? target)
          eng.projMgr.spawn({
            kind: 'arrow', x: t.x, y: t.y - 12, speed: t.def.projSpeed!,
            targetId: tgt.id, damage: dmg, dmgType: t.def.dmgType,
            splash: 0, pierce: 0, sourceTower: t.type, sourceTowerId: t.id,
          })
        }
        break
      }
      case 'cannon': {
        eng.audio.play('cannon')
        eng.projMgr.spawn({
          kind: 'cannonball', x: t.x, y: t.y - 10, speed: t.def.projSpeed!,
          targetId: target.id, damage: dmg, dmgType: t.def.dmgType,
          splash: t.def.splash! * (1 + 0.06 * (t.level - 1)), pierce: 0, sourceTower: t.type, sourceTowerId: t.id,
          burn: maxed ? { dps: dmg * 0.25, dur: 3 } : undefined,
        })
        break
      }
      case 'mage': {
        eng.audio.play('magic')
        eng.projMgr.spawn({
          kind: 'magic', x: t.x, y: t.y - 14, speed: t.def.projSpeed!,
          targetId: target.id, damage: dmg, dmgType: 'magic',
          splash: 0, pierce: 0, sourceTower: t.type, sourceTowerId: t.id,
        })
        if (maxed && candidates.length > 1) {
          const second = candidates.find(e => e.id !== target.id)!
          eng.projMgr.spawn({
            kind: 'magic', x: t.x, y: t.y - 14, speed: t.def.projSpeed!,
            targetId: second.id, damage: dmg * 0.7, dmgType: 'magic',
            splash: 0, pierce: 0, sourceTower: t.type, sourceTowerId: t.id,
          })
        }
        break
      }
      case 'ice': {
        eng.audio.play('ice')
        eng.projMgr.spawn({
          kind: 'ice', x: t.x, y: t.y - 12, speed: t.def.projSpeed!,
          targetId: target.id, damage: dmg, dmgType: 'magic',
          splash: 0, pierce: 0, sourceTower: t.type, sourceTowerId: t.id,
          slow: { mult: t.def.slow!.mult - 0.03 * (t.level - 1), dur: t.def.slow!.dur + 0.3 * (t.level - 1) },
          freezeChance: maxed ? 0.2 : 0,
        })
        break
      }
      case 'poison': {
        eng.audio.play('poison')
        eng.projMgr.spawn({
          kind: 'poison', x: t.x, y: t.y - 12, speed: t.def.projSpeed!,
          targetId: target.id, damage: dmg, dmgType: 'true',
          splash: 0, pierce: 0, sourceTower: t.type, sourceTowerId: t.id,
          dot: { dps: t.def.dot!.dps * statMult(t.level), dur: t.def.dot!.dur },
          armorBreak: maxed ? 6 : 0,
        })
        break
      }
      case 'sniper': {
        eng.audio.play('sniper')
        let final = dmg
        const isCrit = Math.random() < t.def.crit!.chance
        if (isCrit) final *= t.def.crit!.mult
        // instant hitscan with tracer
        eng.particles.lightning([{ x: t.x, y: t.y - 16 }, { x: target.x, y: target.y }], '#fbbf24', 1.5)
        if (isCrit) eng.particles.crit(target.x, target.y)
        // Executioner
        if (maxed && !target.def.stunImmune && target.hp + target.shield < target.maxHp * 0.15) {
          final = target.hp + target.shield + target.armor * 100
          eng.particles.text(target.x, target.y - 16, 'EXECUTED', '#ef4444', 13)
        }
        const dealt = eng.enemyMgr.damage(target, final, t.def.dmgType, t.type)
        t.dmgDealt += dealt
        if (target.dead) t.kills++
        break
      }
      case 'tesla': {
        eng.audio.play('tesla')
        const chains = maxed ? 6 : t.def.chain! + Math.floor((t.level - 1) / 2)
        let current: Enemy | null = target
        let cdmg = dmg
        const hit: number[] = []
        const pts = [{ x: t.x, y: t.y - 14 }]
        while (current && hit.length < chains) {
          hit.push(current.id)
          pts.push({ x: current.x, y: current.y })
          const dealt = eng.enemyMgr.damage(current, cdmg, 'magic', t.type)
          t.dmgDealt += dealt
          if (current.dead) t.kills++
          else if (maxed && !current.def.stunImmune && Math.random() < 0.3) {
            current.fx.stunT = Math.max(current.fx.stunT, 0.5)
          }
          cdmg *= 0.75
          const cx: number = current.x, cy: number = current.y
          const nearby: Enemy[] = eng.enemyMgr.inRadius(cx, cy, 110)
            .filter((e: Enemy) => !hit.includes(e.id))
          current = nearby.length ? nearby.reduce((a: Enemy, b: Enemy) =>
            ((a.x - cx) ** 2 + (a.y - cy) ** 2 < (b.x - cx) ** 2 + (b.y - cy) ** 2 ? a : b)) : null
        }
        eng.particles.lightning(pts, '#7dd3fc', 2.5)
        break
      }
      case 'laser': break // handled as beam
    }
  }

  setTargetMode(t: Tower, mode: TargetMode) { t.targetMode = mode }

  clear() { this.towers.length = 0 }
}
