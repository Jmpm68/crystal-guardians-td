import type { BoltFX, Particle, Vec, ZoneFX } from '../types'

const POOL_SIZE = 900

/** Pooled particle system: explosions, hits, crits, lightning, smoke, fire,
 *  ice shards, gold coins, and floating damage/text numbers. */
export class ParticleSystem {
  pool: Particle[] = []
  bolts: BoltFX[] = []
  zones: ZoneFX[] = []
  private cursor = 0

  constructor() {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool.push({
        x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2,
        color: '#fff', kind: 'circle', active: false,
      })
    }
  }

  private next(): Particle {
    // ring-buffer allocation: reuse oldest slot
    for (let i = 0; i < POOL_SIZE; i++) {
      this.cursor = (this.cursor + 1) % POOL_SIZE
      if (!this.pool[this.cursor].active) return this.pool[this.cursor]
    }
    this.cursor = (this.cursor + 1) % POOL_SIZE
    return this.pool[this.cursor]
  }

  spawn(p: Partial<Particle> & { x: number; y: number }): void {
    const s = this.next()
    s.active = true
    s.vx = 0; s.vy = 0; s.gravity = 0; s.text = undefined
    s.kind = 'circle'; s.size = 3; s.color = '#fff'
    Object.assign(s, p)
    s.maxLife = p.maxLife ?? p.life ?? 0.5
    s.life = s.maxLife
  }

  burst(x: number, y: number, count: number, color: string, speed = 90, size = 3, life = 0.5, kind: Particle['kind'] = 'circle', gravity = 0) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.4 + Math.random() * 0.6)
      this.spawn({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.4), size: size * (0.6 + Math.random() * 0.8),
        color, kind, gravity,
      })
    }
  }

  explosion(x: number, y: number, r: number, color = '#fb923c') {
    this.burst(x, y, 14, color, 140, 4, 0.5)
    this.burst(x, y, 8, '#fde68a', 90, 3, 0.35, 'spark')
    this.burst(x, y, 6, '#57534e', 40, 5, 0.9)          // smoke
    this.spawn({ x, y, life: 0.35, size: r, color, kind: 'ring' })
  }

  hit(x: number, y: number, color: string) { this.burst(x, y, 5, color, 80, 2.5, 0.3, 'spark') }

  crit(x: number, y: number) {
    this.burst(x, y, 10, '#fbbf24', 130, 3, 0.4, 'spark')
    this.text(x, y - 8, 'CRIT!', '#fbbf24', 16)
  }

  iceShards(x: number, y: number) { this.burst(x, y, 8, '#a5f3fc', 100, 3, 0.45, 'shard') }
  fire(x: number, y: number) { this.burst(x, y, 4, '#f97316', 45, 3, 0.4, 'circle', -60) }
  gold(x: number, y: number, amt: number) {
    this.burst(x, y, Math.min(6, 2 + Math.floor(amt / 8)), '#fcd34d', 70, 3, 0.6, 'circle', 160)
    this.text(x, y - 12, `+${amt}`, '#fde68a', 12)
  }

  text(x: number, y: number, text: string, color: string, size = 13) {
    this.spawn({ x, y, vy: -42, life: 0.9, size, color, kind: 'text', text })
  }

  damageNumber(x: number, y: number, amount: number, color = '#f8fafc') {
    if (amount < 1) return
    this.text(x + (Math.random() * 12 - 6), y - 10, Math.round(amount).toString(), color, 11)
  }

  lightning(pts: Vec[], color = '#7dd3fc', width = 2.5) {
    // jitter intermediate points for a jagged bolt look
    const jag: Vec[] = []
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]
      jag.push(a)
      const segs = 4
      for (let s = 1; s < segs; s++) {
        const t = s / segs
        jag.push({
          x: a.x + (b.x - a.x) * t + (Math.random() * 14 - 7),
          y: a.y + (b.y - a.y) * t + (Math.random() * 14 - 7),
        })
      }
    }
    jag.push(pts[pts.length - 1])
    this.bolts.push({ pts: jag, life: 0.18, maxLife: 0.18, color, width })
  }

  zone(z: Omit<ZoneFX, 'maxLife'>) { this.zones.push({ ...z, maxLife: z.life }) }

  update(dt: number) {
    for (const p of this.pool) {
      if (!p.active) continue
      p.life -= dt
      if (p.life <= 0) { p.active = false; continue }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.gravity) p.vy += p.gravity * dt
      p.vx *= 1 - 1.6 * dt
      p.vy *= 1 - (p.gravity ? 0 : 1.6) * dt
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1)
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      this.zones[i].life -= dt
      if (this.zones[i].life <= 0) this.zones.splice(i, 1)
    }
  }

  clear() {
    for (const p of this.pool) p.active = false
    this.bolts.length = 0
    this.zones.length = 0
  }
}
