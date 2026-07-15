import type { Enemy, Projectile, Tower } from '../types'
import { GRID_H, GRID_W, MAP_H, MAP_W, TILE } from '../config/maps'
import { MAX_LEVEL, TOWERS } from '../config/towers'
import { seededRandom } from './utils'
import type { Engine } from './Engine'
import type { HeroUnit } from './Hero'

/** Canvas renderer. Terrain is cached to an offscreen canvas; entities are
 *  drawn each frame in logical map coordinates (ctx is pre-scaled). */
export class Renderer {
  private terrain: HTMLCanvasElement
  private heroImg: HTMLImageElement | null = null

  constructor(private engine: Engine) {
    this.terrain = document.createElement('canvas')
    this.terrain.width = MAP_W
    this.terrain.height = MAP_H
    this.drawTerrain()
    // hero portrait avatar shown on the battlefield
    if (engine.hero) {
      this.heroImg = new Image()
      this.heroImg.src = engine.hero.def.portrait
    }
  }

  private drawTerrain() {
    const g = this.terrain.getContext('2d')!
    const theme = this.engine.map.theme
    const rand = seededRandom(this.engine.map.id.length * 977 + 13)

    // grass checker
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        g.fillStyle = (gx + gy) % 2 === 0 ? theme.grass1 : theme.grass2
        g.fillRect(gx * TILE, gy * TILE, TILE, TILE)
      }
    }
    // soft vignette
    const vg = g.createRadialGradient(MAP_W / 2, MAP_H / 2, MAP_H / 2, MAP_W / 2, MAP_H / 2, MAP_W * 0.75)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.35)')
    g.fillStyle = vg
    g.fillRect(0, 0, MAP_W, MAP_H)

    // decorations: bushes & crystals on non-buildable-adjacent spots
    for (let i = 0; i < 90; i++) {
      const x = rand() * MAP_W, y = rand() * MAP_H
      if (this.engine.path.distanceTo(x, y) < TILE * 1.1) continue
      const r = 2 + rand() * 4
      if (rand() < 0.75) {
        g.fillStyle = theme.deco
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.08)'
        g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, Math.PI * 2); g.fill()
      } else {
        // crystal shard
        g.save()
        g.translate(x, y)
        g.rotate(rand() * 0.6 - 0.3)
        g.fillStyle = theme.crystal
        g.globalAlpha = 0.9
        g.beginPath()
        g.moveTo(0, -r * 2.2); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0)
        g.closePath(); g.fill()
        g.globalAlpha = 1
        g.restore()
      }
    }

    // path (rounded thick polyline + edge)
    const pts = this.engine.path.pts
    const drawPath = (w: number, color: string) => {
      g.strokeStyle = color
      g.lineWidth = w
      g.lineJoin = 'round'
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
      g.stroke()
    }
    drawPath(TILE * 0.95, theme.pathEdge)
    drawPath(TILE * 0.78, theme.path)
    // path center dashes
    g.setLineDash([6, 14])
    drawPath(2, 'rgba(255,255,255,0.25)')
    g.setLineDash([])

    // spawn portal + base
    const s = pts[0], e = pts[pts.length - 1]
    // portal
    const pg = g.createRadialGradient(s.x, s.y, 2, s.x, s.y, 26)
    pg.addColorStop(0, '#c4b5fd'); pg.addColorStop(1, 'rgba(76,29,149,0)')
    g.fillStyle = pg
    g.beginPath(); g.arc(s.x, s.y, 26, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#8b5cf6'; g.lineWidth = 3
    g.beginPath(); g.arc(s.x, s.y, 16, 0, Math.PI * 2); g.stroke()
    // base castle
    g.fillStyle = '#cbd5e1'
    g.fillRect(e.x - 20, e.y - 18, 40, 34)
    g.fillStyle = '#94a3b8'
    g.fillRect(e.x - 26, e.y - 26, 12, 42)
    g.fillRect(e.x + 14, e.y - 26, 12, 42)
    g.fillStyle = '#64748b'
    for (const bx of [-26, -12, 14]) g.fillRect(e.x + bx, e.y - 30, 8, 6)
    g.fillStyle = '#fbbf24'
    g.beginPath()
    g.moveTo(e.x, e.y - 40); g.lineTo(e.x + 14, e.y - 34); g.lineTo(e.x, y2(e.y))
    g.closePath(); g.fill()
    g.fillStyle = '#475569'
    g.fillRect(e.x - 1, e.y - 40, 2, 14)
    function y2(v: number) { return v - 28 }
  }

  render(ctx: CanvasRenderingContext2D) {
    const eng = this.engine
    ctx.save()
    // screen shake
    if (eng.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * eng.shake, (Math.random() - 0.5) * eng.shake)
    }
    ctx.drawImage(this.terrain, 0, 0)

    this.drawBuildPreview(ctx)
    this.drawZones(ctx)

    // draw order: ground enemies, towers, hero, flying enemies, projectiles, fx
    const ground: Enemy[] = [], flying: Enemy[] = []
    for (const e of eng.enemyMgr.enemies) (e.def.flying ? flying : ground).push(e)
    for (const e of ground) this.drawEnemy(ctx, e)
    for (const t of eng.towerMgr.towers) this.drawTower(ctx, t)
    if (eng.hero) this.drawHero(ctx, eng.hero)
    for (const e of flying) this.drawEnemy(ctx, e)
    for (const p of eng.projMgr.projectiles) this.drawProjectile(ctx, p)
    this.drawBeams(ctx)
    this.drawBolts(ctx)
    this.drawParticles(ctx)
    ctx.restore()
  }

  private drawBuildPreview(ctx: CanvasRenderingContext2D) {
    const eng = this.engine
    // selected tower range
    if (eng.selectedTowerId !== null) {
      const t = eng.towerMgr.byId(eng.selectedTowerId)
      if (t) this.drawRangeCircle(ctx, t.x, t.y, eng.towerMgr.range(t), t.def.color)
    }
    // selected hero range
    if (eng.heroSelected && eng.hero && !eng.hero.dead) {
      this.drawRangeCircle(ctx, eng.hero.x, eng.hero.y, eng.hero.range, eng.hero.def.color)
    }
    const tile = eng.hoverTile
    if (!tile || !eng.pendingBuild) return
    const ok = eng.isBuildable(tile.gx, tile.gy) && !eng.towerMgr.towerAt(tile.gx, tile.gy)
    const cx = tile.gx * TILE + TILE / 2, cy = tile.gy * TILE + TILE / 2
    if (ok) {
      const def = TOWERS[eng.pendingBuild]
      this.drawRangeCircle(ctx, cx, cy, def.range, def.color)
    }
    ctx.fillStyle = ok ? 'rgba(74,222,128,0.25)' : 'rgba(248,113,113,0.25)'
    ctx.fillRect(tile.gx * TILE, tile.gy * TILE, TILE, TILE)
    ctx.strokeStyle = ok ? '#4ade80' : '#f87171'
    ctx.lineWidth = 2
    ctx.strokeRect(tile.gx * TILE + 1, tile.gy * TILE + 1, TILE - 2, TILE - 2)
  }

  drawRangeCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#e2e8f0') {
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = color
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 0.8
    ctx.strokeStyle = color
    ctx.setLineDash([6, 6])
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
  }

  // ── enemies ──
  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy) {
    const { size, color } = e.def
    ctx.save()
    ctx.translate(e.x, e.y)
    if (e.phased) ctx.globalAlpha = 0.3

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)'
    ctx.beginPath()
    ctx.ellipse(0, size * 0.75 + (e.def.flying ? 12 : 0), size * 0.8, size * 0.3, 0, 0, Math.PI * 2)
    ctx.fill()

    const frozen = e.fx.freezeT > 0
    const stunned = e.fx.stunT > 0 || e.fx.rootT > 0
    const wob = Math.sin(e.wobble) * 1.5

    // body
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : frozen ? '#a5f3fc' : color
    ctx.beginPath()
    ctx.arc(0, wob, size, 0, Math.PI * 2)
    ctx.fill()
    // rim light
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(0, wob, size - 1, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke()

    // eyes
    ctx.fillStyle = '#0f172a'
    ctx.beginPath(); ctx.arc(-size * 0.35, wob - size * 0.15, size * 0.16, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(size * 0.35, wob - size * 0.15, size * 0.16, 0, Math.PI * 2); ctx.fill()

    // type accents
    if (e.def.flying) { // wings
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      const flap = Math.sin(e.wobble * 3) * 0.4
      for (const dir of [-1, 1]) {
        ctx.save()
        ctx.translate(dir * size * 0.9, wob - 2)
        ctx.rotate(dir * (0.5 + flap))
        ctx.beginPath()
        ctx.ellipse(0, 0, size * 0.8, size * 0.35, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    if (e.type === 'armored' || e.type === 'tank') { // plating
      ctx.strokeStyle = 'rgba(15,23,42,0.55)'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(0, wob, size * 0.65, 0, Math.PI * 2); ctx.stroke()
    }
    if (e.type === 'boss' || e.type === 'miniboss' || e.type === 'elite') { // crown
      ctx.fillStyle = '#fbbf24'
      const cw = size * 0.8
      ctx.beginPath()
      ctx.moveTo(-cw / 2, wob - size - 2)
      ctx.lineTo(-cw / 2, wob - size - 8)
      ctx.lineTo(-cw / 6, wob - size - 4)
      ctx.lineTo(0, wob - size - 10)
      ctx.lineTo(cw / 6, wob - size - 4)
      ctx.lineTo(cw / 2, wob - size - 8)
      ctx.lineTo(cw / 2, wob - size - 2)
      ctx.closePath(); ctx.fill()
    }
    if (e.maxShield > 0 && e.shield > 0) { // shield bubble
      ctx.strokeStyle = 'rgba(34,211,238,0.8)'
      ctx.lineWidth = 2
      ctx.globalAlpha *= 0.5 + 0.5 * (e.shield / e.maxShield)
      ctx.beginPath(); ctx.arc(0, wob, size + 4, 0, Math.PI * 2); ctx.stroke()
      ctx.globalAlpha = e.phased ? 0.3 : 1
    }
    if (frozen) { // ice block
      ctx.fillStyle = 'rgba(165,243,252,0.4)'
      ctx.fillRect(-size - 2, wob - size - 2, size * 2 + 4, size * 2 + 4)
    }
    if (stunned && !frozen) { // stun stars
      ctx.fillStyle = '#fde68a'
      for (let i = 0; i < 3; i++) {
        const a = e.wobble * 2 + i * (Math.PI * 2 / 3)
        ctx.beginPath()
        ctx.arc(Math.cos(a) * size, wob - size - 4 + Math.sin(a) * 3, 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    if (e.fx.poisonT > 0) {
      ctx.fillStyle = 'rgba(132,204,22,0.7)'
      ctx.beginPath(); ctx.arc(size * 0.5, wob - size * 0.6, 2.5, 0, Math.PI * 2); ctx.fill()
    }
    if (e.fx.burnT > 0) {
      ctx.fillStyle = 'rgba(249,115,22,0.8)'
      ctx.beginPath(); ctx.arc(-size * 0.5, wob - size * 0.7, 2.5, 0, Math.PI * 2); ctx.fill()
    }

    // health bar
    const hpFrac = e.hp / e.maxHp
    if (hpFrac < 1) {
      const w = size * 2.2
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(-w / 2, wob - size - 8, w, 4)
      ctx.fillStyle = hpFrac > 0.5 ? '#4ade80' : hpFrac > 0.25 ? '#facc15' : '#ef4444'
      ctx.fillRect(-w / 2, wob - size - 8, w * hpFrac, 4)
      if (e.maxShield > 0 && e.shield > 0) {
        ctx.fillStyle = '#22d3ee'
        ctx.fillRect(-w / 2, wob - size - 11, w * (e.shield / e.maxShield), 2)
      }
    }
    ctx.restore()
  }

  // ── towers ──
  private drawTower(ctx: CanvasRenderingContext2D, t: Tower) {
    const c = t.def.color
    ctx.save()
    ctx.translate(t.x, t.y)

    // blessing glow
    if (t.buffT > 0) {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 24)
      glow.addColorStop(0, 'rgba(253,230,138,0.55)')
      glow.addColorStop(1, 'rgba(253,230,138,0)')
      ctx.fillStyle = glow
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill()
    }

    // base plinth
    ctx.fillStyle = 'rgba(0,0,0,0.3)'
    ctx.beginPath(); ctx.ellipse(0, 8, 15, 6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#334155'
    ctx.beginPath(); ctx.arc(0, 2, 13, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#475569'
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill()

    // level pips
    for (let i = 0; i < t.level; i++) {
      const a = Math.PI * 0.75 + i * (Math.PI * 1.5 / (MAX_LEVEL - 1))
      ctx.fillStyle = i < t.level ? (t.level >= MAX_LEVEL ? '#fde68a' : '#e2e8f0') : '#1e293b'
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 15, Math.sin(a) * 15 + 2, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }

    // turret head, rotated
    ctx.rotate(t.angle)
    ctx.fillStyle = c
    switch (t.type) {
      case 'archer':
        ctx.fillRect(-3, -3, 13, 6)
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill()
        break
      case 'cannon':
        ctx.fillRect(-4, -5, 16, 10)
        ctx.fillStyle = '#1c1917'
        ctx.beginPath(); ctx.arc(13, 0, 4, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = c
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill()
        break
      case 'mage': {
        ctx.rotate(-t.angle) // orb doesn't rotate
        const pulse = 1 + Math.sin(performance.now() / 300) * 0.15
        ctx.beginPath(); ctx.arc(0, -4, 6 * pulse, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ddd6fe'
        ctx.beginPath(); ctx.arc(0, -4, 3 * pulse, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'ice':
        ctx.rotate(-t.angle)
        ctx.beginPath()
        ctx.moveTo(0, -12); ctx.lineTo(5, -2); ctx.lineTo(0, 2); ctx.lineTo(-5, -2)
        ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#cffafe'
        ctx.beginPath()
        ctx.moveTo(0, -9); ctx.lineTo(2.5, -3); ctx.lineTo(0, -1); ctx.lineTo(-2.5, -3)
        ctx.closePath(); ctx.fill()
        break
      case 'poison':
        ctx.rotate(-t.angle)
        ctx.fillRect(-4, -6, 8, 9)
        ctx.beginPath(); ctx.arc(0, -7, 3.5, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.fillRect(-2.5, -5, 2, 6)
        break
      case 'sniper':
        ctx.fillRect(-3, -2.5, 19, 5)
        ctx.fillStyle = '#78716c'
        ctx.fillRect(4, -4, 5, 8)
        ctx.fillStyle = c
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill()
        break
      case 'tesla': {
        ctx.rotate(-t.angle)
        ctx.fillStyle = '#475569'
        ctx.fillRect(-3, -10, 6, 10)
        const zap = Math.sin(performance.now() / 120) > 0
        ctx.fillStyle = zap ? '#bae6fd' : c
        ctx.beginPath(); ctx.arc(0, -11, 4.5, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'laser':
        ctx.fillRect(-2, -4, 15, 8)
        ctx.fillStyle = '#fecdd3'
        ctx.fillRect(11, -2, 5, 4)
        ctx.fillStyle = c
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill()
        break
    }
    ctx.restore()
  }

  // ── hero ──
  private drawHero(ctx: CanvasRenderingContext2D, h: HeroUnit) {
    ctx.save()
    ctx.translate(h.x, h.y)

    if (h.dead) {
      ctx.globalAlpha = 0.45
      ctx.fillStyle = '#94a3b8'
      ctx.font = 'bold 11px system-ui'
      ctx.textAlign = 'center'
      ctx.fillText(`⌛ ${Math.ceil(h.respawnT)}s`, 0, -24)
    }

    const bob = Math.sin(h.bob) * 2
    const c = h.def.color, c2 = h.def.color2

    // shadow + element aura
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath(); ctx.ellipse(0, 14, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill()
    if (!h.dead) {
      const aura = ctx.createRadialGradient(0, bob, 3, 0, bob, 22)
      aura.addColorStop(0, c + '55')
      aura.addColorStop(1, c + '00')
      ctx.fillStyle = aura
      ctx.beginPath(); ctx.arc(0, bob, 22, 0, Math.PI * 2); ctx.fill()
    }

    // cast flash
    if (h.castAnim > 0) {
      ctx.fillStyle = c + '66'
      ctx.beginPath(); ctx.arc(0, bob - 2, 17 + h.castAnim * 14, 0, Math.PI * 2); ctx.fill()
    }
    // weapon swing arc on attack (behind the avatar)
    if (h.attackAnim > 0) {
      ctx.strokeStyle = c
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(h.facing * 8, bob)
      ctx.lineTo(h.facing * 17, bob - 8 - h.attackAnim * 14)
      ctx.stroke()
    }
    // Pau keeps her fairy wings behind the avatar
    if (h.def.id === 'pau' && !h.dead) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      const flap = Math.sin(h.bob * 2.4) * 0.35
      for (const dir of [-1, 1]) {
        ctx.save()
        ctx.translate(dir * 11, bob - 4)
        ctx.rotate(dir * (0.5 + flap))
        ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
      }
    }
    // circular portrait avatar (the hero's face on the battlefield)
    const r = 13
    const img = this.heroImg
    if (h.dead) ctx.filter = 'grayscale(1)'
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save()
      ctx.beginPath(); ctx.arc(0, bob - 2, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip()
      // square crop from the top of the portrait (the face)
      const side = img.naturalWidth
      ctx.drawImage(img, 0, 0, side, side, -r, bob - 2 - r, r * 2, r * 2)
      ctx.restore()
    } else {
      ctx.fillStyle = c2
      ctx.beginPath(); ctx.arc(0, bob - 2, r, 0, Math.PI * 2); ctx.fill()
    }
    ctx.filter = 'none'
    // element ring around the avatar
    ctx.strokeStyle = c
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.arc(0, bob - 2, r, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(0, bob - 2, r + 1.8, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()

    // hp/mana bars
    if (!h.dead) {
      ctx.save()
      ctx.translate(h.x, h.y)
      const w = 26
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(-w / 2, -26, w, 3.5)
      ctx.fillStyle = '#4ade80'
      ctx.fillRect(-w / 2, -26, w * Math.max(0, h.hp / h.maxHp), 3.5)
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(-w / 2, -21.5, w, 2.5)
      ctx.fillStyle = '#60a5fa'
      ctx.fillRect(-w / 2, -21.5, w * (h.mana / h.maxMana), 2.5)
      // level badge
      ctx.fillStyle = h.def.color
      ctx.beginPath(); ctx.arc(-w / 2 - 5, -23, 5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 7px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(h.level), -w / 2 - 5, -22.5)
      ctx.restore()
    }
  }

  // ── projectiles ──
  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
    ctx.save()
    ctx.translate(p.x, p.y)
    const angle = Math.atan2(p.vy, p.vx)
    switch (p.kind) {
      case 'arrow':
        ctx.rotate(angle)
        ctx.strokeStyle = '#e7e5e4'
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(5, 0); ctx.stroke()
        ctx.fillStyle = '#a3e635'
        ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(2, -2.5); ctx.lineTo(2, 2.5); ctx.closePath(); ctx.fill()
        break
      case 'cannonball':
        ctx.fillStyle = '#1c1917'
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.25)'
        ctx.beginPath(); ctx.arc(-1.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill()
        break
      case 'fireball': {
        const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 7)
        grad.addColorStop(0, '#fef3c7'); grad.addColorStop(0.5, '#f97316'); grad.addColorStop(1, 'rgba(239,68,68,0)')
        ctx.fillStyle = grad
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'ice':
        ctx.rotate(angle + performance.now() / 200)
        ctx.fillStyle = '#a5f3fc'
        ctx.beginPath()
        ctx.moveTo(0, -5); ctx.lineTo(4, 0); ctx.lineTo(0, 5); ctx.lineTo(-4, 0)
        ctx.closePath(); ctx.fill()
        break
      case 'poison':
        ctx.fillStyle = '#84cc16'
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.4)'
        ctx.beginPath(); ctx.arc(-1, -1, 1.5, 0, Math.PI * 2); ctx.fill()
        break
      case 'magic': {
        const g2 = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 6)
        g2.addColorStop(0, '#ede9fe'); g2.addColorStop(1, 'rgba(167,139,250,0)')
        ctx.fillStyle = g2
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'spirit': {
        const g3 = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 5)
        g3.addColorStop(0, '#dcfce7'); g3.addColorStop(1, 'rgba(74,222,128,0)')
        ctx.fillStyle = g3
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'lance':
        ctx.rotate(angle)
        ctx.fillStyle = '#bae6fd'
        ctx.beginPath()
        ctx.moveTo(8, 0); ctx.lineTo(-6, -3); ctx.lineTo(-3, 0); ctx.lineTo(-6, 3)
        ctx.closePath(); ctx.fill()
        break
    }
    ctx.restore()
  }

  private drawBeams(ctx: CanvasRenderingContext2D) {
    const eng = this.engine
    for (const t of eng.towerMgr.towers) {
      if (!t.def.beam || t.targetId === null) continue
      const target = eng.enemyMgr.byId(t.targetId)
      if (!target) continue
      const intensity = t.beamRamp / 3
      ctx.save()
      ctx.strokeStyle = `rgba(251,113,133,${0.35 + intensity * 0.3})`
      ctx.lineWidth = 5 * intensity
      ctx.beginPath(); ctx.moveTo(t.x, t.y - 8); ctx.lineTo(target.x, target.y); ctx.stroke()
      ctx.strokeStyle = '#fff1f2'
      ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(t.x, t.y - 8); ctx.lineTo(target.x, target.y); ctx.stroke()
      ctx.restore()
    }
  }

  private drawBolts(ctx: CanvasRenderingContext2D) {
    for (const b of this.engine.particles.bolts) {
      const a = b.life / b.maxLife
      ctx.save()
      ctx.globalAlpha = a
      ctx.strokeStyle = b.color
      ctx.lineWidth = b.width
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(b.pts[0].x, b.pts[0].y)
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i].x, b.pts[i].y)
      ctx.stroke()
      ctx.globalAlpha = a * 0.5
      ctx.lineWidth = b.width * 2.5
      ctx.stroke()
      ctx.restore()
    }
  }

  private drawZones(ctx: CanvasRenderingContext2D) {
    const now = performance.now()
    for (const z of this.engine.particles.zones) {
      const a = Math.min(1, z.life / z.maxLife * 2)
      ctx.save()
      ctx.globalAlpha = a * 0.5
      switch (z.kind) {
        case 'whirlpool': {
          for (let i = 0; i < 3; i++) {
            ctx.strokeStyle = z.color
            ctx.lineWidth = 3
            ctx.beginPath()
            const rot = now / 300 + i * 2.1
            ctx.arc(z.x, z.y, z.r * (0.35 + i * 0.28), rot, rot + Math.PI * 1.3)
            ctx.stroke()
          }
          break
        }
        case 'forest':
          ctx.fillStyle = z.color
          ctx.globalAlpha = a * 0.12
          ctx.fillRect(0, 0, MAP_W, MAP_H)
          break
        case 'holy': {
          const g = ctx.createRadialGradient(z.x, z.y, 5, z.x, z.y, z.r)
          g.addColorStop(0, z.color + '66'); g.addColorStop(1, z.color + '00')
          ctx.fillStyle = g
          ctx.fillRect(z.x - z.r, z.y - z.r, z.r * 2, z.r * 2)
          break
        }
        case 'quake':
          ctx.strokeStyle = z.color
          ctx.lineWidth = 4 * a
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r * (1 - z.life / z.maxLife), 0, Math.PI * 2); ctx.stroke()
          break
        case 'storm':
          ctx.fillStyle = z.color
          ctx.globalAlpha = a * 0.08
          ctx.fillRect(0, 0, MAP_W, MAP_H)
          break
        case 'wall':
          ctx.strokeStyle = z.color
          ctx.lineWidth = 6
          ctx.globalAlpha = a * 0.7
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke()
          break
      }
      ctx.restore()
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.engine.particles.pool) {
      if (!p.active) continue
      const a = p.life / p.maxLife
      ctx.save()
      ctx.globalAlpha = a
      switch (p.kind) {
        case 'circle':
          ctx.fillStyle = p.color
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill()
          break
        case 'spark':
          ctx.strokeStyle = p.color
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04)
          ctx.stroke()
          break
        case 'shard':
          ctx.fillStyle = p.color
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(Math.atan2(p.vy, p.vx))
          ctx.beginPath()
          ctx.moveTo(p.size, 0); ctx.lineTo(-p.size * 0.6, -p.size * 0.5); ctx.lineTo(-p.size * 0.6, p.size * 0.5)
          ctx.closePath(); ctx.fill()
          ctx.restore()
          break
        case 'ring':
          ctx.strokeStyle = p.color
          ctx.lineWidth = 3 * a
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - a * 0.6), 0, Math.PI * 2); ctx.stroke()
          break
        case 'text':
          ctx.fillStyle = p.color
          ctx.font = `bold ${p.size}px system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.strokeStyle = 'rgba(0,0,0,0.7)'
          ctx.lineWidth = 3
          ctx.strokeText(p.text ?? '', p.x, p.y)
          ctx.fillText(p.text ?? '', p.x, p.y)
          break
      }
      ctx.restore()
    }
  }
}
