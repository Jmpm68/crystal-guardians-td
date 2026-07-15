import type { Enemy, HeroDef, HeroTalents } from '../types'
import { HERO_MAX_LEVEL, RELICS, heroXpForLevel } from '../config/heroes'
import type { Engine } from './Engine'

/** A deployed hero defender: auto-attacks, auto-casts skills, manual ultimate,
 *  gains XP/levels, spends talent points, equips relics. */
export class HeroUnit {
  x = 0; y = 0
  targetX = 0; targetY = 0
  level = 1
  xp = 0
  hp: number
  mana: number
  attackCd = 0
  abilityCds = [0, 0, 0]
  ultCd = 0
  dead = false
  respawnT = 0
  talents: HeroTalents = { might: 0, haste: 0, wisdom: 0, spirit: 0 }
  talentPoints = 0
  relics: string[] = []
  facing = 1
  bob = 0
  attackAnim = 0
  castAnim = 0
  speechT = 0

  constructor(public def: HeroDef, private engine: Engine) {
    this.hp = def.hp
    this.mana = def.mana * 0.5
  }

  // ── derived stats (base × level × talents × relics) ──
  private lvlMult(per: number) { return 1 + per * (this.level - 1) }
  get maxHp() { return this.def.hp * this.lvlMult(0.12) * (this.hasRelic('Crystal Aegis') ? 1.3 : 1) }
  get maxMana() { return this.def.mana * this.lvlMult(0.06) }
  get manaRegen() {
    return this.def.manaRegen * this.lvlMult(0.05) * (1 + 0.12 * this.talents.spirit)
      * (this.hasRelic('Mana Prism') ? 1.6 : 1)
  }
  get attackDamage() {
    return this.def.attackDamage * this.lvlMult(0.15) * (1 + 0.08 * this.talents.might)
      * (this.hasRelic('Guardian Blade') ? 1.4 : 1)
  }
  get attackSpeed() {
    return this.def.attackSpeed * this.lvlMult(0.04) * (1 + 0.06 * this.talents.haste)
      * (this.hasRelic('Swift Band') ? 1.25 : 1)
  }
  get range() { return this.def.range * (this.hasRelic('Ancient Sigil') ? 1.15 : 1) }
  get abilityPower() {
    return this.lvlMult(0.18) * (1 + 0.1 * this.talents.wisdom)
      * (this.hasRelic('Ancient Sigil') ? 1.25 : 1)
  }
  hasRelic(name: string) { return this.relics.includes(name) }

  buyRelic(name: string): boolean {
    const relic = RELICS.find(r => r.name === name)
    if (!relic || this.relics.includes(name)) return false
    if (this.engine.gold < relic.cost) return false
    this.engine.gold -= relic.cost
    this.relics.push(name)
    this.engine.audio.play('upgrade')
    this.engine.particles.burst(this.x, this.y, 12, this.def.color, 90, 3, 0.7, 'spark')
    return true
  }

  spendTalent(key: keyof HeroTalents): boolean {
    if (this.talentPoints <= 0) return false
    this.talents[key]++
    this.talentPoints--
    this.engine.audio.play('click')
    return true
  }

  gainXp(amount: number) {
    if (this.level >= HERO_MAX_LEVEL) return
    this.xp += amount
    while (this.level < HERO_MAX_LEVEL && this.xp >= heroXpForLevel(this.level)) {
      this.xp -= heroXpForLevel(this.level)
      this.level++
      this.talentPoints++
      this.engine.audio.play('levelup')
      this.engine.particles.burst(this.x, this.y, 20, this.def.color, 120, 4, 0.9, 'spark')
      this.engine.particles.text(this.x, this.y - 30, `LEVEL ${this.level}!`, this.def.color, 16)
      this.speak()
    }
  }

  speak() {
    const line = this.def.voice[Math.floor(Math.random() * this.def.voice.length)]
    this.engine.heroSpeech = { text: `${this.def.name}: “${line}”`, t: 3.5 }
  }

  moveTo(x: number, y: number) {
    const eng = this.engine
    this.targetX = Math.max(20, Math.min(eng.width - 20, x))
    this.targetY = Math.max(20, Math.min(eng.height - 20, y))
  }

  update(dt: number) {
    const eng = this.engine
    this.bob += dt * 4
    if (this.attackAnim > 0) this.attackAnim -= dt
    if (this.castAnim > 0) this.castAnim -= dt

    if (this.dead) {
      this.respawnT -= dt
      if (this.respawnT <= 0) {
        this.dead = false
        this.hp = this.maxHp * 0.6
        eng.particles.burst(this.x, this.y, 16, this.def.color, 100, 4, 0.8)
        eng.particles.text(this.x, this.y - 24, `${this.def.name} returns!`, this.def.color, 14)
      }
      return
    }

    // regen
    this.mana = Math.min(this.maxMana, this.mana + this.manaRegen * dt)
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.015 * dt)
    for (let i = 0; i < 3; i++) if (this.abilityCds[i] > 0) this.abilityCds[i] -= dt
    if (this.ultCd > 0) this.ultCd -= dt

    // movement toward ordered position
    const dx = this.targetX - this.x, dy = this.targetY - this.y
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d > 4) {
      const ms = this.def.moveSpeed * (1 + 0.03 * (this.level - 1))
      this.x += (dx / d) * Math.min(ms * dt, d)
      this.y += (dy / d) * Math.min(ms * dt, d)
      this.facing = dx >= 0 ? 1 : -1
    }

    // contact damage from enemies walking over the hero
    const contact = eng.enemyMgr.inRadius(this.x, this.y, 26, true)
    if (contact.length > 0) {
      const dps = contact.reduce((a, e) => a + 6 + e.def.size, 0)
      const mitigated = dps * (30 / (30 + this.def.armor))
      this.hp -= mitigated * dt
      if (Math.random() < dt * 3) eng.particles.hit(this.x, this.y, '#f87171')
      if (this.hp <= 0) {
        this.dead = true
        this.respawnT = 12
        eng.audio.play('death')
        eng.particles.explosion(this.x, this.y, 30, this.def.color)
        eng.particles.text(this.x, this.y - 24, `${this.def.name} has fallen!`, '#f87171', 14)
      }
    }
    if (this.dead) return

    // ── auto-attack ──
    this.attackCd -= dt
    if (this.attackCd <= 0) {
      const targets = eng.enemyMgr.inRadius(this.x, this.y, this.range)
      if (targets.length > 0) {
        const target = targets.reduce((a, b) => (a.dist > b.dist ? a : b))
        this.attackCd = 1 / this.attackSpeed
        this.attackAnim = 0.25
        this.facing = target.x >= this.x ? 1 : -1
        this.autoAttack(target)
      }
    }

    // ── auto-cast unlocked abilities ──
    for (let i = 0; i < 3; i++) {
      const ab = this.def.abilities[i]
      if (this.level < ab.unlockLevel) continue
      if (this.abilityCds[i] > 0 || this.mana < ab.mana) continue
      if (this.castAbility(i)) {
        this.mana -= ab.mana
        this.abilityCds[i] = ab.cd
        this.castAnim = 0.4
      }
    }
  }

  private autoAttack(target: Enemy) {
    const eng = this.engine
    const dmg = this.attackDamage * (Math.random() < this.def.critChance ? 2 : 1)
    const id = this.def.id
    eng.audio.play('herohit')

    // ranged bolt in the hero's element color
    eng.projMgr.spawn({
      kind: id === 'ac' ? 'lance' : id === 'jm' ? 'fireball' : 'spirit',
      x: this.x, y: this.y - 16, speed: 400, targetId: target.id,
      damage: dmg, dmgType: this.def.dmgType, splash: 0, pierce: 0, fromHero: true,
      burn: id === 'jm' ? { dps: dmg * 0.3, dur: 4 } : undefined,       // Cinder Heart
      slow: id === 'stef' ? { mult: 0.7, dur: 2 } : undefined,          // Tidal Touch
    })
    // AC's Static Blade passive: small chain arc
    if (id === 'ac') {
      const near = eng.enemyMgr.inRadius(target.x, target.y, 90).filter(e => e.id !== target.id)
      if (near.length > 0) {
        const second = near[0]
        eng.particles.lightning([{ x: target.x, y: target.y }, { x: second.x, y: second.y }], '#7dd3fc', 1.5)
        eng.enemyMgr.damage(second, dmg * 0.4, 'magic')
      }
    }
  }

  /** Returns true if the ability found a valid moment to cast (else keep mana). */
  private castAbility(i: number): boolean {
    const eng = this.engine
    const ap = this.abilityPower
    const id = this.def.id
    const enemiesNear = (r: number) => eng.enemyMgr.inRadius(this.x, this.y, r)
    const anyEnemies = eng.enemyMgr.enemies.filter(e => !e.dead && !e.phased)
    const ability = this.def.abilities[i]

    const announce = () => {
      eng.particles.text(this.x, this.y - 34, ability.name + '!', this.def.color, 13)
    }

    switch (`${id}:${i}`) {
      // ── Angge — Celestial Queen ──
      case 'angge:0': { // Healing Light
        if (eng.lives >= eng.maxLives) return false
        eng.lives = Math.min(eng.maxLives, eng.lives + 1)
        eng.audio.play('heal')
        eng.particles.burst(this.x, this.y, 14, '#fde68a', 70, 3, 0.9, 'spark')
        announce()
        return true
      }
      case 'angge:1': { // Blessing
        const towers = eng.towerMgr.towers.filter(t => (t.x - this.x) ** 2 + (t.y - this.y) ** 2 < 180 ** 2)
        if (towers.length === 0) return false
        for (const t of towers) { t.buffMult = 1.4; t.buffT = 6 }
        eng.audio.play('heal')
        eng.particles.zone({ x: this.x, y: this.y, r: 180, life: 1.2, color: '#fde68a', kind: 'holy' })
        announce()
        return true
      }
      case 'angge:2': { // Radiant Smite
        const targets = enemiesNear(this.range + 40)
        if (targets.length === 0) return false
        const t = targets[0]
        for (const e of eng.enemyMgr.inRadius(t.x, t.y, 60)) {
          eng.enemyMgr.damage(e, 60 * ap, 'magic')
        }
        eng.particles.explosion(t.x, t.y, 60, '#fde68a')
        announce()
        return true
      }
      // ── JM — Infernal Lord ──
      case 'jm:0': { // Fireball
        const targets = enemiesNear(this.range + 60)
        if (targets.length === 0) return false
        eng.projMgr.spawn({
          kind: 'fireball', x: this.x, y: this.y - 16, speed: 320,
          targetId: targets[0].id, damage: 45 * ap, dmgType: 'magic',
          splash: 55, pierce: 0, fromHero: true, burn: { dps: 12 * ap, dur: 3 },
        })
        announce()
        return true
      }
      case 'jm:1': { // Meteor Shower
        if (anyEnemies.length < 3) return false
        for (let m = 0; m < 6; m++) {
          const e = anyEnemies[Math.floor(Math.random() * anyEnemies.length)]
          window.setTimeout(() => {
            if (e.dead) return
            eng.particles.explosion(e.x, e.y, 45, '#f97316')
            for (const hit of eng.enemyMgr.inRadius(e.x, e.y, 45)) {
              eng.enemyMgr.damage(hit, 35 * ap, 'magic')
            }
            eng.addShake(3)
          }, m * 160)
        }
        eng.audio.play('explosion')
        announce()
        return true
      }
      case 'jm:2': { // Lava Explosion
        const targets = enemiesNear(130)
        if (targets.length < 2) return false
        for (const e of targets) {
          eng.enemyMgr.damage(e, 55 * ap, 'magic')
          e.fx.burnDps = Math.max(e.fx.burnDps, 10 * ap)
          e.fx.burnT = 4
        }
        eng.particles.explosion(this.x, this.y, 130, '#ef4444')
        eng.addShake(5)
        announce()
        return true
      }
      // ── Stef — Water Guardian ──
      case 'stef:0': { // Water Blast
        const targets = enemiesNear(this.range + 40)
        if (targets.length === 0) return false
        const t = targets.reduce((a, b) => (a.hp > b.hp ? a : b))
        eng.enemyMgr.damage(t, 70 * ap, 'magic')
        eng.particles.burst(t.x, t.y, 12, '#38bdf8', 110, 4, 0.5)
        announce()
        return true
      }
      case 'stef:1': { // Tsunami
        if (anyEnemies.length < 3) return false
        for (const e of anyEnemies) {
          eng.enemyMgr.damage(e, 28 * ap, 'magic')
          if (!e.dead) { e.fx.slowMult = Math.min(e.fx.slowMult, 0.5); e.fx.slowT = 3 }
        }
        eng.particles.zone({ x: eng.width / 2, y: eng.height / 2, r: 400, life: 1, color: '#38bdf8', kind: 'storm' })
        eng.audio.play('ult')
        announce()
        return true
      }
      case 'stef:2': { // Flash Freeze
        const targets = enemiesNear(this.range + 40)
        if (targets.length === 0) return false
        const t = targets[0]
        for (const e of eng.enemyMgr.inRadius(t.x, t.y, 80)) {
          if (!e.def.stunImmune) { e.fx.freezeT = 2; eng.stats.enemiesFrozen++ }
          eng.enemyMgr.damage(e, 20 * ap, 'magic')
          eng.particles.iceShards(e.x, e.y)
        }
        eng.audio.play('freeze')
        announce()
        return true
      }
      // ── Chim — Earth Guardian ──
      case 'chim:0': { // Crystal Spike
        const targets = enemiesNear(this.range + 30)
        if (targets.length === 0) return false
        const t = targets.reduce((a, b) => (a.hp > b.hp ? a : b))
        eng.enemyMgr.damage(t, 85 * ap, 'physical')
        eng.particles.burst(t.x, t.y, 10, '#a3e635', 90, 4, 0.5, 'shard')
        announce()
        return true
      }
      case 'chim:1': { // Stone Wall
        const targets = enemiesNear(150)
        if (targets.length < 2) return false
        for (const e of targets) {
          if (!e.def.stunImmune) e.fx.stunT = Math.max(e.fx.stunT, 2.5)
        }
        eng.particles.zone({ x: this.x, y: this.y, r: 150, life: 2.5, color: '#a8a29e', kind: 'wall' })
        eng.addShake(3)
        announce()
        return true
      }
      case 'chim:2': { // Earthquake
        const targets = enemiesNear(170)
        if (targets.length < 2) return false
        for (const e of targets) {
          eng.enemyMgr.damage(e, 45 * ap, 'physical')
          if (!e.dead) { e.fx.armorBreak = Math.max(e.fx.armorBreak, 8); e.fx.armorBreakT = 5 }
        }
        eng.particles.zone({ x: this.x, y: this.y, r: 170, life: 0.8, color: '#a16207', kind: 'quake' })
        eng.addShake(7)
        eng.audio.play('explosion')
        announce()
        return true
      }
      // ── Pau — Forest Fairy ──
      case 'pau:0': { // Forest Spirits
        const targets = enemiesNear(this.range + 50)
        if (targets.length === 0) return false
        for (const e of targets.slice(0, 4)) {
          eng.projMgr.spawn({
            kind: 'spirit', x: this.x, y: this.y - 16, speed: 300,
            targetId: e.id, damage: 30 * ap, dmgType: 'magic',
            splash: 0, pierce: 0, fromHero: true,
          })
        }
        announce()
        return true
      }
      case 'pau:1': { // Entangling Roots
        const targets = enemiesNear(160)
        if (targets.length < 2) return false
        for (const e of targets) {
          if (!e.def.stunImmune) e.fx.rootT = Math.max(e.fx.rootT, 2.5)
          eng.particles.burst(e.x, e.y, 5, '#4ade80', 40, 3, 0.7)
        }
        announce()
        return true
      }
      case 'pau:2': { // Bloom
        const bonus = Math.round(30 + 12 * this.level)
        eng.addGold(bonus, this.x, this.y)
        announce()
        return true
      }
      // ── AC — Storm Knight ──
      case 'ac:0': { // Lightning Dash
        const targets = enemiesNear(200)
        if (targets.length < 2) return false
        const pts = [{ x: this.x, y: this.y }]
        for (const e of targets.slice(0, 5)) {
          eng.enemyMgr.damage(e, 40 * ap, 'magic')
          pts.push({ x: e.x, y: e.y })
        }
        eng.particles.lightning(pts, '#7dd3fc', 3)
        const last = pts[pts.length - 1]
        this.x = last.x; this.y = last.y
        this.targetX = last.x; this.targetY = last.y
        eng.audio.play('tesla')
        announce()
        return true
      }
      case 'ac:1': { // Thunder Strike
        const targets = enemiesNear(this.range + 60)
        if (targets.length === 0) return false
        const t = targets.reduce((a, b) => (a.hp > b.hp ? a : b))
        eng.enemyMgr.damage(t, 100 * ap, 'magic')
        if (!t.dead && !t.def.stunImmune) t.fx.stunT = Math.max(t.fx.stunT, 1)
        eng.particles.lightning([{ x: t.x, y: t.y - 120 }, { x: t.x, y: t.y }], '#e0f2fe', 4)
        eng.addShake(3)
        eng.audio.play('tesla')
        announce()
        return true
      }
      case 'ac:2': { // Ice Lance
        const targets = enemiesNear(this.range + 80)
        if (targets.length === 0) return false
        const t = targets[0]
        const dx = t.x - this.x, dy = t.y - this.y
        const d = Math.sqrt(dx * dx + dy * dy) || 1
        const p = eng.projMgr.spawn({
          kind: 'lance', x: this.x, y: this.y - 10, speed: 450,
          targetId: null, damage: 45 * ap, dmgType: 'magic',
          splash: 0, pierce: 6, fromHero: true,
          slow: { mult: 0.6, dur: 2.5 },
        })
        p.vx = (dx / d) * p.speed
        p.vy = (dy / d) * p.speed
        eng.audio.play('ice')
        announce()
        return true
      }
    }
    return false
  }

  /** Manual cinematic ultimate. Returns false if not ready. */
  castUltimate(): boolean {
    const eng = this.engine
    if (this.dead || this.ultCd > 0 || this.mana < this.def.ultimate.mana) return false
    const anyEnemies = eng.enemyMgr.enemies.filter(e => !e.dead)
    if (anyEnemies.length === 0) return false
    this.mana -= this.def.ultimate.mana
    this.ultCd = this.def.ultimate.cd
    this.castAnim = 0.8
    const ap = this.abilityPower
    eng.stats.ultimatesCast++
    eng.audio.play('ult')
    eng.addShake(10)
    this.speak()
    eng.particles.text(this.x, this.y - 40, this.def.ultimate.name + '!', this.def.color, 18)

    switch (this.def.id) {
      case 'angge': { // Heaven's Judgment
        eng.particles.zone({ x: eng.width / 2, y: eng.height / 2, r: 600, life: 1.6, color: '#fde68a', kind: 'holy' })
        for (const e of anyEnemies) {
          eng.particles.lightning([{ x: e.x, y: e.y - 140 }, { x: e.x, y: e.y }], '#fef3c7', 3)
          eng.enemyMgr.damage(e, 130 * ap, 'magic')
        }
        eng.lives = Math.min(eng.maxLives, eng.lives + 3)
        eng.audio.play('heal')
        break
      }
      case 'jm': { // Volcanic Eruption
        let i = 0
        for (const e of anyEnemies) {
          window.setTimeout(() => {
            if (e.dead) return
            eng.particles.explosion(e.x, e.y, 55, '#ef4444')
            for (const hit of eng.enemyMgr.inRadius(e.x, e.y, 55)) {
              eng.enemyMgr.damage(hit, 90 * ap, 'magic')
              if (!hit.dead) { hit.fx.burnDps = Math.max(hit.fx.burnDps, 20 * ap); hit.fx.burnT = 5 }
            }
            eng.addShake(4)
          }, (i++ % 10) * 120)
        }
        break
      }
      case 'stef': { // Grand Whirlpool
        const center = anyEnemies.reduce((best, e) =>
          eng.enemyMgr.inRadius(e.x, e.y, 130).length > eng.enemyMgr.inRadius(best.x, best.y, 130).length ? e : best)
        eng.particles.zone({ x: center.x, y: center.y, r: 130, life: 4, color: '#38bdf8', kind: 'whirlpool' })
        for (const e of eng.enemyMgr.inRadius(center.x, center.y, 130)) {
          if (!e.def.stunImmune) e.fx.stunT = Math.max(e.fx.stunT, 4)
          e.fx.slowMult = 0.3; e.fx.slowT = 6
        }
        // crushing damage over 4s
        for (let tick = 0; tick < 8; tick++) {
          window.setTimeout(() => {
            for (const e of eng.enemyMgr.inRadius(center.x, center.y, 130)) {
              eng.enemyMgr.damage(e, 22 * ap, 'magic', undefined, tick % 2 === 1)
            }
          }, tick * 500)
        }
        break
      }
      case 'chim': { // Crystal Pillars
        for (const e of anyEnemies) {
          eng.particles.burst(e.x, e.y, 8, '#a3e635', 80, 5, 0.8, 'shard')
          eng.enemyMgr.damage(e, 110 * ap, 'physical')
          if (!e.dead && !e.def.stunImmune) e.fx.stunT = Math.max(e.fx.stunT, 2.5)
        }
        eng.particles.zone({ x: eng.width / 2, y: eng.height / 2, r: 600, life: 1.4, color: '#a3e635', kind: 'quake' })
        eng.addShake(12)
        break
      }
      case 'pau': { // Enchanted Forest
        eng.particles.zone({ x: eng.width / 2, y: eng.height / 2, r: 600, life: 8, color: '#4ade80', kind: 'forest' })
        eng.towerDamageBuff = 1.5
        eng.towerBuffT = 8
        for (const e of anyEnemies) {
          eng.enemyMgr.damage(e, 40 * ap, 'magic')
          if (!e.dead) { e.fx.slowMult = Math.min(e.fx.slowMult, 0.55); e.fx.slowT = 8 }
        }
        break
      }
      case 'ac': { // Tempest of Encantia
        for (let s = 0; s < 24; s++) {
          window.setTimeout(() => {
            const alive = eng.enemyMgr.enemies.filter(e => !e.dead)
            if (alive.length === 0) return
            const e = alive[Math.floor(Math.random() * alive.length)]
            eng.particles.lightning([{ x: e.x + (Math.random() * 60 - 30), y: e.y - 130 }, { x: e.x, y: e.y }], '#bae6fd', 3)
            eng.enemyMgr.damage(e, 55 * ap, 'magic')
            if (s % 4 === 0) eng.audio.play('tesla')
          }, s * 100)
        }
        eng.particles.zone({ x: eng.width / 2, y: eng.height / 2, r: 600, life: 2.4, color: '#7dd3fc', kind: 'storm' })
        break
      }
    }
    return true
  }
}
