import type { Enemy, Projectile, Tower } from '../types'
import type { Deco } from './Terrain'
import { GRID_H, GRID_W, MAP_H, MAP_W, TILE } from '../config/maps'
import { MAX_LEVEL, TOWERS } from '../config/towers'
import { seededRandom, shade } from './utils'
import type { Engine } from './Engine'
import type { HeroUnit } from './Hero'

// Terrain is rendered once into an offscreen canvas at 2× resolution so it
// stays crisp when the camera zooms in.
const TR = 2

/** Canvas renderer with a 2.5D "fake depth" presentation: angled shadows,
 *  beveled roads, layered decorations, ambient lighting, camera + culling. */
export class Renderer {
  private terrain: HTMLCanvasElement
  private heroImg: HTMLImageElement | null = null
  private view = { x: 0, y: 0, w: MAP_W, h: MAP_H }

  constructor(private engine: Engine) {
    this.terrain = document.createElement('canvas')
    this.terrain.width = MAP_W * TR
    this.terrain.height = MAP_H * TR
    this.drawTerrain()
    if (engine.hero) {
      this.heroImg = new Image()
      this.heroImg.src = engine.hero.def.portrait
    }
  }

  private inView(x: number, y: number, pad = 60): boolean {
    const v = this.view
    return x > v.x - pad && x < v.x + v.w + pad && y > v.y - pad && y < v.y + v.h + pad
  }

  // ══════════════════════════ TERRAIN (cached) ══════════════════════════════
  private drawTerrain() {
    const g = this.terrain.getContext('2d')!
    g.setTransform(TR, 0, 0, TR, 0, 0)
    const eng = this.engine
    const theme = eng.map.theme
    let seed = 13
    for (const ch of eng.map.id) seed = seed * 31 + ch.charCodeAt(0)
    const rand = seededRandom(seed)

    // ── base grass: warm gradient + soft ambient light from the top-left ──
    const base = g.createLinearGradient(0, 0, 0, MAP_H)
    base.addColorStop(0, shade(theme.grass1, 10))
    base.addColorStop(1, shade(theme.grass2, -8))
    g.fillStyle = base
    g.fillRect(0, 0, MAP_W, MAP_H)
    const light = g.createRadialGradient(MAP_W * 0.3, MAP_H * 0.2, 60, MAP_W * 0.3, MAP_H * 0.2, MAP_W * 0.8)
    light.addColorStop(0, 'rgba(255,250,220,0.10)')
    light.addColorStop(1, 'rgba(255,250,220,0)')
    g.fillStyle = light
    g.fillRect(0, 0, MAP_W, MAP_H)

    // ── mottling: layered soft blobs kill any repeating-tile look ──
    for (let i = 0; i < 420; i++) {
      const x = rand() * MAP_W, y = rand() * MAP_H
      const r = 8 + rand() * 42
      const lum = rand()
      g.fillStyle = lum < 0.5
        ? `rgba(0,40,0,${0.02 + lum * 0.05})`
        : `rgba(230,255,160,${0.015 + (lum - 0.5) * 0.05})`
      g.beginPath()
      g.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2)
      g.fill()
    }
    // grass tufts: short blade strokes
    g.lineWidth = 1.2
    for (let i = 0; i < 500; i++) {
      const x = rand() * MAP_W, y = rand() * MAP_H
      if (eng.path.distanceTo(x, y) < TILE * 0.6) continue
      g.strokeStyle = rand() < 0.5 ? 'rgba(255,255,210,0.10)' : 'rgba(0,45,0,0.12)'
      g.beginPath()
      const h = 2.5 + rand() * 3
      g.moveTo(x, y)
      g.quadraticCurveTo(x + (rand() * 2 - 1) * 2, y - h * 0.6, x + (rand() * 2 - 1) * 3, y - h)
      g.stroke()
    }
    // dirt patches
    for (let i = 0; i < 12; i++) {
      const t = rand()
      const p = eng.path.at(eng.path.total * t)
      const a = rand() * Math.PI * 2
      const d = TILE * (1 + rand() * 3)
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d
      if (x < 20 || y < 20 || x > MAP_W - 20 || y > MAP_H - 20) continue
      g.fillStyle = 'rgba(122,96,58,0.16)'
      g.beginPath()
      g.ellipse(x, y, 12 + rand() * 22, 8 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(122,96,58,0.10)'
      g.beginPath()
      g.ellipse(x + 8, y + 5, 8 + rand() * 12, 5 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2)
      g.fill()
    }

    this.drawRoad(g, rand)
    this.drawFeatures(g, rand)

    // decorations (painter's order = sorted by y), each with an angled shadow
    for (const d of eng.terrain.decos) this.drawDeco(g, d, rand)

    this.drawFences(g)
    this.drawPortalAndBase(g)

    // ── map frame: beveled edge + vignette ──
    g.strokeStyle = 'rgba(255,255,230,0.14)'
    g.lineWidth = 2
    g.strokeRect(2, 2, MAP_W - 4, MAP_H - 4)
    g.strokeStyle = 'rgba(0,0,0,0.35)'
    g.lineWidth = 6
    g.strokeRect(0, 0, MAP_W, MAP_H)
    const vg = g.createRadialGradient(MAP_W / 2, MAP_H / 2, MAP_H / 2, MAP_W / 2, MAP_H / 2, MAP_W * 0.72)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(10,5,25,0.30)')
    g.fillStyle = vg
    g.fillRect(0, 0, MAP_W, MAP_H)
  }

  /** Elevated sandy road with drop shadow, bevel highlights, organic edges,
   *  cracks and pebbles. */
  private drawRoad(g: CanvasRenderingContext2D, rand: () => number) {
    const eng = this.engine
    const theme = eng.map.theme
    const pts = eng.path.pts
    const stroke = (w: number, color: string, dash?: number[]) => {
      g.strokeStyle = color
      g.lineWidth = w
      g.lineJoin = 'round'
      g.lineCap = 'round'
      if (dash) g.setLineDash(dash)
      g.beginPath()
      g.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
      g.stroke()
      if (dash) g.setLineDash([])
    }

    // drop shadow (sun from top-left → shadow to bottom-right)
    g.save()
    g.translate(4, 6)
    stroke(TILE * 1.0, 'rgba(20,20,10,0.28)')
    g.restore()
    // dark grass lip
    stroke(TILE * 1.04, shade(theme.grass2, -34))
    // raised border
    stroke(TILE * 0.94, theme.pathEdge)
    // main surface
    stroke(TILE * 0.78, theme.path)
    // sun-lit center band
    stroke(TILE * 0.5, shade(theme.path, 14))
    // bevel: bright top edge
    g.save()
    g.translate(-1.5, -2.5)
    stroke(2.5, 'rgba(255,255,235,0.30)')
    g.restore()
    // bevel: dark under-edge
    g.save()
    g.translate(1.5, 2.5)
    stroke(2.5, 'rgba(60,40,15,0.30)')
    g.restore()

    // organic torn edges: grass bites into the road on both sides
    g.fillStyle = shade(theme.grass2, -10)
    for (let i = 0; i < 240; i++) {
      const p = eng.path.at(rand() * eng.path.total)
      const a = rand() * Math.PI * 2
      const x = p.x + Math.cos(a) * TILE * 0.5
      const y = p.y + Math.sin(a) * TILE * 0.5
      g.beginPath()
      g.arc(x, y, 1.5 + rand() * 3.5, 0, Math.PI * 2)
      g.fill()
    }
    // sand spills outward
    g.fillStyle = theme.path + ''
    g.globalAlpha = 0.35
    for (let i = 0; i < 140; i++) {
      const p = eng.path.at(rand() * eng.path.total)
      const a = rand() * Math.PI * 2
      const x = p.x + Math.cos(a) * TILE * (0.55 + rand() * 0.14)
      const y = p.y + Math.sin(a) * TILE * (0.55 + rand() * 0.14)
      g.beginPath()
      g.arc(x, y, 1.5 + rand() * 3, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1

    // cracks
    g.strokeStyle = 'rgba(90,65,30,0.30)'
    g.lineWidth = 1
    for (let i = 0; i < 70; i++) {
      const d = rand() * eng.path.total
      const p = eng.path.at(d)
      const q = eng.path.at(Math.min(eng.path.total, d + 6))
      const ang = Math.atan2(q.y - p.y, q.x - p.x) + (rand() - 0.5) * 2.4
      const ox = (rand() - 0.5) * TILE * 0.5, oy = (rand() - 0.5) * TILE * 0.5
      const len = 3 + rand() * 8
      g.beginPath()
      g.moveTo(p.x + ox, p.y + oy)
      g.lineTo(p.x + ox + Math.cos(ang) * len, p.y + oy + Math.sin(ang) * len)
      g.stroke()
    }
    // pebbles
    for (let i = 0; i < 90; i++) {
      const p = eng.path.at(rand() * eng.path.total)
      const ox = (rand() - 0.5) * TILE * 0.6, oy = (rand() - 0.5) * TILE * 0.6
      const r = 0.8 + rand() * 1.8
      g.fillStyle = 'rgba(70,50,25,0.25)'
      g.beginPath(); g.arc(p.x + ox, p.y + oy, r, 0, Math.PI * 2); g.fill()
      g.fillStyle = 'rgba(255,250,220,0.20)'
      g.beginPath(); g.arc(p.x + ox - r * 0.4, p.y + oy - r * 0.4, r * 0.5, 0, Math.PI * 2); g.fill()
    }
  }

  /** Designer-defined terrain features (water, rocks, crystals). */
  private drawFeatures(g: CanvasRenderingContext2D, rand: () => number) {
    const eng = this.engine
    const byType = new Map<string, [number, number][]>()
    for (const f of eng.map.features ?? []) {
      const arr = byType.get(f.type) ?? []
      arr.push(...f.tiles)
      byType.set(f.type, arr)
    }
    // water: merge tiles into soft ponds
    const water = (eng.map.features ?? []).filter(f => f.type === 'water')
    for (const f of water) {
      // pond body: rounded blobs per tile, drawn twice (rim then fill)
      for (const pass of [0, 1] as const) {
        for (const [gx, gy] of f.tiles) {
          const x = gx * TILE + TILE / 2, y = gy * TILE + TILE / 2
          g.fillStyle = pass === 0 ? shade(eng.map.theme.grass2, -40) : '#3d7ba6'
          g.beginPath()
          g.ellipse(x, y + (pass === 0 ? 3 : 0), TILE * (pass === 0 ? 0.62 : 0.55), TILE * (pass === 0 ? 0.5 : 0.44), 0, 0, Math.PI * 2)
          g.fill()
        }
      }
      for (const [gx, gy] of f.tiles) {
        const x = gx * TILE + TILE / 2, y = gy * TILE + TILE / 2
        const sheen = g.createRadialGradient(x - 6, y - 5, 2, x, y, TILE * 0.5)
        sheen.addColorStop(0, 'rgba(180,230,255,0.55)')
        sheen.addColorStop(1, 'rgba(180,230,255,0)')
        g.fillStyle = sheen
        g.beginPath()
        g.ellipse(x, y, TILE * 0.55, TILE * 0.44, 0, 0, Math.PI * 2)
        g.fill()
        // ripples
        g.strokeStyle = 'rgba(220,245,255,0.35)'
        g.lineWidth = 1
        g.beginPath()
        g.arc(x + (rand() - 0.5) * 10, y + (rand() - 0.5) * 8, 4 + rand() * 5, 0.2, Math.PI * 0.9)
        g.stroke()
      }
    }
    // rocks feature: boulder clusters
    for (const [gx, gy] of byType.get('rocks') ?? []) {
      const cx = gx * TILE + TILE / 2, cy = gy * TILE + TILE / 2
      for (let i = 0; i < 3; i++) {
        const x = cx + (rand() - 0.5) * 18, y = cy + (rand() - 0.5) * 14
        this.boulder(g, x, y, 6 + rand() * 6, rand)
      }
    }
    // crystals feature: glowing shard clusters in the map's crystal color
    for (const [gx, gy] of byType.get('crystals') ?? []) {
      const cx = gx * TILE + TILE / 2, cy = gy * TILE + TILE / 2
      const glow = g.createRadialGradient(cx, cy, 2, cx, cy, TILE * 0.7)
      glow.addColorStop(0, eng.map.theme.crystal + '55')
      glow.addColorStop(1, eng.map.theme.crystal + '00')
      g.fillStyle = glow
      g.fillRect(cx - TILE, cy - TILE, TILE * 2, TILE * 2)
      for (let i = 0; i < 4; i++) {
        const x = cx + (rand() - 0.5) * 20, y = cy + (rand() - 0.5) * 16
        const h = 8 + rand() * 10
        g.save()
        g.translate(x, y)
        g.rotate((rand() - 0.5) * 0.7)
        g.fillStyle = 'rgba(0,0,0,0.25)'
        g.beginPath(); g.ellipse(2, 3, h * 0.4, h * 0.16, 0, 0, Math.PI * 2); g.fill()
        g.fillStyle = eng.map.theme.crystal
        g.beginPath()
        g.moveTo(0, -h); g.lineTo(h * 0.35, -h * 0.2); g.lineTo(0, h * 0.25); g.lineTo(-h * 0.35, -h * 0.2)
        g.closePath(); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.5)'
        g.beginPath()
        g.moveTo(0, -h); g.lineTo(h * 0.14, -h * 0.35); g.lineTo(0, -h * 0.15)
        g.closePath(); g.fill()
        g.restore()
      }
    }
  }

  private boulder(g: CanvasRenderingContext2D, x: number, y: number, r: number, rand: () => number) {
    g.fillStyle = 'rgba(0,0,0,0.25)'
    g.beginPath(); g.ellipse(x + 3, y + r * 0.7, r * 1.05, r * 0.4, 0, 0, Math.PI * 2); g.fill()
    const pts: [number, number][] = []
    const n = 6
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const rr = r * (0.8 + rand() * 0.35)
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85])
    }
    g.fillStyle = '#8f8d84'
    g.beginPath()
    g.moveTo(pts[0][0], pts[0][1])
    for (const [px, py] of pts) g.lineTo(px, py)
    g.closePath(); g.fill()
    g.fillStyle = 'rgba(255,255,240,0.30)'   // sun-lit facet
    g.beginPath()
    g.moveTo(pts[3][0], pts[3][1]); g.lineTo(pts[4][0], pts[4][1]); g.lineTo(x, y)
    g.closePath(); g.fill()
    g.fillStyle = 'rgba(30,25,20,0.28)'      // shaded base
    g.beginPath()
    g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.lineTo(x, y + r * 0.3)
    g.closePath(); g.fill()
  }

  private drawDeco(g: CanvasRenderingContext2D, d: Deco, rand: () => number) {
    const theme = this.engine.map.theme
    const { x, y, size: s, variant: v } = d
    const shadow = (rx: number, ry: number, ox = 3, oy = 3) => {
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2); g.fill()
    }
    switch (d.kind) {
      case 'bush': {
        shadow(s * 1.1, s * 0.45, 3, s * 0.5)
        const c = shade(theme.deco, Math.round(v * 24) - 12)
        for (const [ox, oy, rr] of [[-s * 0.5, 0, s * 0.7], [s * 0.5, 0, s * 0.7], [0, -s * 0.4, s * 0.8]] as const) {
          g.fillStyle = c
          g.beginPath(); g.arc(x + ox, y + oy, rr, 0, Math.PI * 2); g.fill()
        }
        g.fillStyle = 'rgba(255,255,220,0.22)'
        g.beginPath(); g.arc(x - s * 0.3, y - s * 0.55, s * 0.42, 0, Math.PI * 2); g.fill()
        if (v > 0.6) { // berries
          g.fillStyle = '#e85d75'
          for (let i = 0; i < 3; i++) {
            g.beginPath(); g.arc(x + (v * 7 - 3) + i * 3 - 3, y - i * 2, 1.2, 0, Math.PI * 2); g.fill()
          }
        }
        break
      }
      case 'tree': {
        shadow(s * 1.15, s * 0.42, 5, s * 0.55)
        g.fillStyle = '#6b4a2e'
        g.fillRect(x - 2, y - 3, 4, 8)
        const canopyY = y - s * 0.55
        g.fillStyle = shade(theme.deco, -24)
        g.beginPath(); g.arc(x, canopyY + 2, s * 0.95, 0, Math.PI * 2); g.fill()
        g.fillStyle = shade(theme.deco, Math.round(v * 20) - 4)
        g.beginPath(); g.arc(x, canopyY, s * 0.85, 0, Math.PI * 2); g.fill()
        g.fillStyle = 'rgba(255,255,215,0.25)'
        g.beginPath(); g.arc(x - s * 0.3, canopyY - s * 0.32, s * 0.45, 0, Math.PI * 2); g.fill()
        break
      }
      case 'rock':
        this.boulder(g, x, y, s, rand)
        break
      case 'flower': {
        const colors = ['#f9a8d4', '#fde68a', '#c4b5fd', '#fca5a5', '#ffffff']
        const c = colors[Math.floor(v * colors.length) % colors.length]
        g.fillStyle = 'rgba(0,0,0,0.15)'
        g.beginPath(); g.ellipse(x + 1, y + 1.5, s, s * 0.5, 0, 0, Math.PI * 2); g.fill()
        g.fillStyle = c
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + v * 6
          g.beginPath(); g.arc(x + Math.cos(a) * s * 0.9, y + Math.sin(a) * s * 0.9, s * 0.62, 0, Math.PI * 2); g.fill()
        }
        g.fillStyle = '#fbbf24'
        g.beginPath(); g.arc(x, y, s * 0.5, 0, Math.PI * 2); g.fill()
        break
      }
      case 'mushroom': {
        shadow(s * 0.9, s * 0.4, 2, s * 0.6)
        g.fillStyle = '#e8ddc8'
        g.fillRect(x - s * 0.28, y - s * 0.4, s * 0.56, s * 0.9)
        g.fillStyle = v > 0.5 ? '#d95f5f' : '#c98a4b'
        g.beginPath(); g.ellipse(x, y - s * 0.5, s, s * 0.62, 0, Math.PI, 0); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.7)'
        for (let i = 0; i < 3; i++) {
          g.beginPath(); g.arc(x - s * 0.5 + i * s * 0.5, y - s * 0.62, s * 0.12, 0, Math.PI * 2); g.fill()
        }
        break
      }
      case 'stump': {
        shadow(s * 1.1, s * 0.45, 3, s * 0.4)
        g.fillStyle = '#7a563a'
        g.beginPath(); g.ellipse(x, y + s * 0.25, s, s * 0.5, 0, 0, Math.PI * 2); g.fill()
        g.fillRect(x - s, y - s * 0.35, s * 2, s * 0.6)
        g.fillStyle = '#c9a678'
        g.beginPath(); g.ellipse(x, y - s * 0.35, s, s * 0.5, 0, 0, Math.PI * 2); g.fill()
        g.strokeStyle = 'rgba(122,86,58,0.6)'
        g.lineWidth = 1
        for (let i = 1; i <= 2; i++) {
          g.beginPath(); g.ellipse(x, y - s * 0.35, s * i / 3, s * 0.5 * i / 3, 0, 0, Math.PI * 2); g.stroke()
        }
        break
      }
      case 'log': {
        const a = v * Math.PI
        g.save()
        g.translate(x, y)
        g.rotate(a)
        g.fillStyle = 'rgba(0,0,0,0.22)'
        g.beginPath(); g.ellipse(2, 4, s, s * 0.34, 0, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#7a563a'
        g.beginPath()
        g.roundRect(-s, -s * 0.3, s * 2, s * 0.6, 3)
        g.fill()
        g.fillStyle = 'rgba(255,240,210,0.28)'
        g.fillRect(-s, -s * 0.3, s * 2, s * 0.18)
        g.fillStyle = '#c9a678'
        g.beginPath(); g.ellipse(s, 0, s * 0.14, s * 0.3, 0, 0, Math.PI * 2); g.fill()
        g.restore()
        break
      }
      case 'lantern': {
        shadow(4, 2, 2, 8)
        const glow = g.createRadialGradient(x, y - 8, 1, x, y - 8, 22)
        glow.addColorStop(0, 'rgba(255,200,90,0.5)')
        glow.addColorStop(1, 'rgba(255,200,90,0)')
        g.fillStyle = glow
        g.beginPath(); g.arc(x, y - 8, 22, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#4b3a28'
        g.fillRect(x - 1.2, y - 8, 2.4, 15)
        g.fillStyle = '#2f2418'
        g.beginPath(); g.roundRect(x - 4, y - 15, 8, 9, 2); g.fill()
        g.fillStyle = '#ffd76e'
        g.beginPath(); g.roundRect(x - 2.5, y - 13.5, 5, 6, 1.5); g.fill()
        break
      }
    }
  }

  private drawFences(g: CanvasRenderingContext2D) {
    const eng = this.engine
    const rows = [{ y: 14, alpha: 0.8 }, { y: MAP_H - 12, alpha: 1 }]
    for (const row of rows) {
      let runStart: number | null = null
      for (let x = 18; x <= MAP_W - 18; x += 26) {
        const clear = eng.path.distanceTo(x, row.y) > TILE * 1.15
        if (clear && runStart === null) runStart = x
        if ((!clear || x + 26 > MAP_W - 18) && runStart !== null) {
          const runEnd = clear ? x : x - 26
          if (runEnd - runStart >= 52) this.fenceRun(g, runStart, runEnd, row.y)
          runStart = null
        }
      }
    }
  }

  private fenceRun(g: CanvasRenderingContext2D, x0: number, x1: number, y: number) {
    // rails
    g.strokeStyle = '#6e4f31'
    g.lineWidth = 2.4
    for (const oy of [-6, -1]) {
      g.beginPath()
      g.moveTo(x0, y + oy)
      g.lineTo(x1, y + oy)
      g.stroke()
    }
    // posts with shadows
    for (let x = x0; x <= x1; x += 26) {
      g.fillStyle = 'rgba(0,0,0,0.22)'
      g.beginPath(); g.ellipse(x + 2, y + 6, 4, 1.6, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#7d5b39'
      g.fillRect(x - 1.8, y - 10, 3.6, 16)
      g.fillStyle = 'rgba(255,240,210,0.3)'
      g.fillRect(x - 1.8, y - 10, 1.4, 16)
    }
  }

  private drawPortalAndBase(g: CanvasRenderingContext2D) {
    const pts = this.engine.path.pts
    const s = pts[0], e = pts[pts.length - 1]
    // spawn portal
    const pg = g.createRadialGradient(s.x, s.y, 2, s.x, s.y, 30)
    pg.addColorStop(0, '#d8ccff')
    pg.addColorStop(0.5, 'rgba(139,92,246,0.5)')
    pg.addColorStop(1, 'rgba(76,29,149,0)')
    g.fillStyle = pg
    g.beginPath(); g.arc(s.x, s.y, 30, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#8b5cf6'
    g.lineWidth = 3.5
    g.beginPath(); g.arc(s.x, s.y, 17, 0, Math.PI * 2); g.stroke()
    g.strokeStyle = 'rgba(216,204,255,0.8)'
    g.lineWidth = 1.5
    g.beginPath(); g.arc(s.x, s.y, 12, 0, Math.PI * 2); g.stroke()

    // castle base with drop shadow + stone shading
    g.fillStyle = 'rgba(0,0,0,0.30)'
    g.beginPath(); g.ellipse(e.x + 4, e.y + 20, 34, 10, 0, 0, Math.PI * 2); g.fill()
    const stone = (x: number, y: number, w: number, h: number, c1: string, c2: string) => {
      const lg = g.createLinearGradient(x, y, x, y + h)
      lg.addColorStop(0, c1); lg.addColorStop(1, c2)
      g.fillStyle = lg
      g.fillRect(x, y, w, h)
    }
    stone(e.x - 26, e.y - 26, 12, 44, '#d7dde6', '#8d99ab')   // left turret
    stone(e.x + 14, e.y - 26, 12, 44, '#d7dde6', '#8d99ab')   // right turret
    stone(e.x - 20, e.y - 16, 40, 34, '#c3ccd9', '#7d8a9d')   // keep
    g.fillStyle = '#5a6678'
    for (const bx of [-26, -18, -10, 14, 22]) g.fillRect(e.x + bx, e.y - 31, 7, 6)  // crenellations
    g.fillStyle = '#3f4c60'
    g.beginPath()   // gate
    g.moveTo(e.x - 8, e.y + 18); g.lineTo(e.x - 8, e.y + 2)
    g.arc(e.x, e.y + 2, 8, Math.PI, 0)
    g.lineTo(e.x + 8, e.y + 18)
    g.closePath(); g.fill()
    g.fillStyle = 'rgba(255,255,240,0.35)'  // sunlit edge
    g.fillRect(e.x - 26, e.y - 26, 2, 44)
    g.fillRect(e.x - 20, e.y - 16, 2, 34)
    // banner
    g.fillStyle = '#475569'
    g.fillRect(e.x - 1, e.y - 44, 2, 16)
    g.fillStyle = '#fbbf24'
    g.beginPath()
    g.moveTo(e.x + 1, e.y - 44); g.lineTo(e.x + 15, e.y - 38); g.lineTo(e.x + 1, e.y - 32)
    g.closePath(); g.fill()
  }

  // ═══════════════════════════ FRAME RENDER ═════════════════════════════════
  render(ctx: CanvasRenderingContext2D, Vw: number, Vh: number) {
    const eng = this.engine
    eng.camera.apply(ctx, Vw, Vh)
    if (eng.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * eng.shake, (Math.random() - 0.5) * eng.shake)
    }
    this.view = eng.camera.viewRect()

    ctx.drawImage(this.terrain, 0, 0, MAP_W, MAP_H)

    this.drawBuildPreview(ctx)
    this.drawZones(ctx)

    const ground: Enemy[] = [], flying: Enemy[] = []
    for (const e of eng.enemyMgr.enemies) {
      if (!this.inView(e.x, e.y)) continue
      ;(e.def.flying ? flying : ground).push(e)
    }
    for (const e of ground) this.drawEnemy(ctx, e)
    for (const t of eng.towerMgr.towers) {
      if (this.inView(t.x, t.y)) this.drawTower(ctx, t)
    }
    if (eng.hero) this.drawHero(ctx, eng.hero)
    for (const e of flying) this.drawEnemy(ctx, e)
    for (const p of eng.projMgr.projectiles) {
      if (this.inView(p.x, p.y)) this.drawProjectile(ctx, p)
    }
    this.drawBeams(ctx)
    this.drawBolts(ctx)
    this.drawParticles(ctx)
  }

  // ─── placement preview / selection indicators ──────────────────────────────
  private drawBuildPreview(ctx: CanvasRenderingContext2D) {
    const eng = this.engine
    // selected tower: range + outline glow
    if (eng.selectedTowerId !== null) {
      const t = eng.towerMgr.byId(eng.selectedTowerId)
      if (t) {
        this.drawRangeCircle(ctx, t.x, t.y, eng.towerMgr.range(t), t.def.color)
        this.selectionRing(ctx, t.x, t.y, 17, t.def.color, 1)
      }
    }
    // hovered tower (not selected): subtle range + glow
    const tile = eng.hoverTile
    if (tile && !eng.pendingBuild && eng.selectedTowerId === null) {
      const t = eng.towerMgr.towerAt(tile.gx, tile.gy)
      if (t) {
        ctx.save()
        ctx.globalAlpha = 0.55
        this.drawRangeCircle(ctx, t.x, t.y, eng.towerMgr.range(t), t.def.color)
        ctx.restore()
        this.selectionRing(ctx, t.x, t.y, 17, '#ffffff', 0.5)
      }
    }
    // selected hero range
    if (eng.heroSelected && eng.hero && !eng.hero.dead) {
      this.drawRangeCircle(ctx, eng.hero.x, eng.hero.y, eng.hero.range, eng.hero.def.color)
    }

    // build ghost: snapped tile + transparent tower + range
    if (!tile || !eng.pendingBuild) return
    const def = TOWERS[eng.pendingBuild]
    const ok = eng.isBuildable(tile.gx, tile.gy) && !eng.towerMgr.towerAt(tile.gx, tile.gy)
    const cx = tile.gx * TILE + TILE / 2, cy = tile.gy * TILE + TILE / 2
    if (ok) this.drawRangeCircle(ctx, cx, cy, def.range, def.color)
    // tile highlight
    ctx.fillStyle = ok ? 'rgba(74,222,128,0.28)' : 'rgba(248,113,113,0.30)'
    ctx.beginPath(); ctx.roundRect(tile.gx * TILE + 2, tile.gy * TILE + 2, TILE - 4, TILE - 4, 6); ctx.fill()
    ctx.strokeStyle = ok ? '#4ade80' : '#f87171'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.roundRect(tile.gx * TILE + 2, tile.gy * TILE + 2, TILE - 4, TILE - 4, 6); ctx.stroke()
    // ghost tower
    ctx.save()
    ctx.globalAlpha = ok ? 0.75 : 0.4
    this.towerBody(ctx, cx, cy, def.color, eng.pendingBuild, 1, -Math.PI / 2, 1)
    if (!ok) {
      ctx.globalAlpha = 0.9
      ctx.strokeStyle = '#f87171'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8)
      ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8)
      ctx.stroke()
    }
    ctx.restore()
  }

  private selectionRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, strength: number) {
    ctx.save()
    const pulse = 1 + Math.sin(performance.now() / 260) * 0.06
    const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.7)
    glow.addColorStop(0, color + '00')
    glow.addColorStop(0.7, color + (strength >= 1 ? '44' : '22'))
    glow.addColorStop(1, color + '00')
    ctx.fillStyle = glow
    ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.5 + strength * 0.4
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x, y + 1, r * pulse, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
  }

  drawRangeCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#e2e8f0') {
    ctx.save()
    const grad = ctx.createRadialGradient(x, y, r * 0.7, x, y, r)
    grad.addColorStop(0, color + '14')
    grad.addColorStop(1, color + '30')
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.85
    ctx.setLineDash([7, 7])
    ctx.lineDashOffset = -performance.now() / 60
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
  }

  // ─── enemies ───────────────────────────────────────────────────────────────
  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy) {
    const { size, color } = e.def
    ctx.save()
    ctx.translate(e.x, e.y)
    // spawn scale-in
    if (e.spawnAnim > 0) {
      const p = 1 - e.spawnAnim / 0.3
      ctx.globalAlpha = p
      ctx.scale(0.4 + p * 0.6, 0.4 + p * 0.6)
    }
    if (e.phased) ctx.globalAlpha *= 0.3

    // angled shadow
    ctx.fillStyle = 'rgba(0,0,0,0.30)'
    ctx.beginPath()
    ctx.ellipse(2, size * 0.8 + (e.def.flying ? 12 : 0), size * 0.85, size * 0.32, 0, 0, Math.PI * 2)
    ctx.fill()

    const frozen = e.fx.freezeT > 0
    const stunned = e.fx.stunT > 0 || e.fx.rootT > 0
    const wob = Math.sin(e.wobble) * 1.5

    // body with dark outline for readability
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : frozen ? '#a5f3fc' : color
    ctx.strokeStyle = 'rgba(18,16,30,0.6)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(0, wob, size, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // rim light
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(0, wob, size - 1.5, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke()

    // eyes
    ctx.fillStyle = '#0f172a'
    ctx.beginPath(); ctx.arc(-size * 0.35, wob - size * 0.15, size * 0.16, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(size * 0.35, wob - size * 0.15, size * 0.16, 0, Math.PI * 2); ctx.fill()

    if (e.def.flying) {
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
    if (e.type === 'armored' || e.type === 'tank') {
      ctx.strokeStyle = 'rgba(15,23,42,0.55)'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(0, wob, size * 0.65, 0, Math.PI * 2); ctx.stroke()
    }
    if (e.type === 'boss' || e.type === 'miniboss' || e.type === 'elite') {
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
    if (e.maxShield > 0 && e.shield > 0) {
      ctx.strokeStyle = 'rgba(34,211,238,0.8)'
      ctx.lineWidth = 2
      const keep = ctx.globalAlpha
      ctx.globalAlpha = keep * (0.5 + 0.5 * (e.shield / e.maxShield))
      ctx.beginPath(); ctx.arc(0, wob, size + 4, 0, Math.PI * 2); ctx.stroke()
      ctx.globalAlpha = keep
    }
    if (frozen) {
      ctx.fillStyle = 'rgba(165,243,252,0.4)'
      ctx.beginPath(); ctx.roundRect(-size - 2, wob - size - 2, size * 2 + 4, size * 2 + 4, 4); ctx.fill()
    }
    if (stunned && !frozen) {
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

    const hpFrac = e.hp / e.maxHp
    if (hpFrac < 1) {
      const w = size * 2.2
      ctx.fillStyle = 'rgba(0,0,0,0.6)'
      ctx.beginPath(); ctx.roundRect(-w / 2 - 0.5, wob - size - 8.5, w + 1, 5, 2); ctx.fill()
      ctx.fillStyle = hpFrac > 0.5 ? '#4ade80' : hpFrac > 0.25 ? '#facc15' : '#ef4444'
      ctx.beginPath(); ctx.roundRect(-w / 2, wob - size - 8, w * hpFrac, 4, 2); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      ctx.fillRect(-w / 2, wob - size - 8, w * hpFrac, 1.2)
      if (e.maxShield > 0 && e.shield > 0) {
        ctx.fillStyle = '#22d3ee'
        ctx.beginPath(); ctx.roundRect(-w / 2, wob - size - 11, w * (e.shield / e.maxShield), 2, 1); ctx.fill()
      }
    }
    ctx.restore()
  }

  // ─── towers ────────────────────────────────────────────────────────────────
  /** Shared tower body painter (used by live towers and the placement ghost). */
  private towerBody(
    ctx: CanvasRenderingContext2D, x: number, y: number, color: string,
    type: Tower['type'], level: number, angle: number, scale: number,
  ) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)

    // angled drop shadow + stone plinth (elevated 2.5D look)
    ctx.fillStyle = 'rgba(0,0,0,0.32)'
    ctx.beginPath(); ctx.ellipse(3, 10, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#3b4252'
    ctx.beginPath(); ctx.ellipse(0, 6, 14.5, 8, 0, 0, Math.PI * 2); ctx.fill()
    const plinth = ctx.createLinearGradient(0, -12, 0, 8)
    plinth.addColorStop(0, '#6b7689')
    plinth.addColorStop(1, '#454e60')
    ctx.fillStyle = plinth
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 8, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#78849a'
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2); ctx.fill()
    // stone seams
    ctx.strokeStyle = 'rgba(20,24,34,0.35)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(-9, 3); ctx.lineTo(-3, 5); ctx.moveTo(4, 5); ctx.lineTo(10, 2); ctx.stroke()
    // sunlit rim
    ctx.strokeStyle = 'rgba(255,255,240,0.35)'
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.ellipse(0, -0.5, 10.5, 6, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke()

    // turret head
    ctx.save()
    ctx.translate(0, -3)
    ctx.rotate(angle)
    ctx.fillStyle = color
    switch (type) {
      case 'archer':
        ctx.fillRect(-3, -3, 13, 6)
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill()
        break
      case 'cannon':
        ctx.fillRect(-4, -5, 16, 10)
        ctx.fillStyle = '#1c1917'
        ctx.beginPath(); ctx.arc(13, 0, 4, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = color
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill()
        break
      case 'mage': {
        ctx.rotate(-angle)
        const pulse = 1 + Math.sin(performance.now() / 300) * 0.15
        ctx.beginPath(); ctx.arc(0, -3, 6 * pulse, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ddd6fe'
        ctx.beginPath(); ctx.arc(0, -3, 3 * pulse, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'ice':
        ctx.rotate(-angle)
        ctx.beginPath()
        ctx.moveTo(0, -12); ctx.lineTo(5, -2); ctx.lineTo(0, 2); ctx.lineTo(-5, -2)
        ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#cffafe'
        ctx.beginPath()
        ctx.moveTo(0, -9); ctx.lineTo(2.5, -3); ctx.lineTo(0, -1); ctx.lineTo(-2.5, -3)
        ctx.closePath(); ctx.fill()
        break
      case 'poison':
        ctx.rotate(-angle)
        ctx.fillRect(-4, -6, 8, 9)
        ctx.beginPath(); ctx.arc(0, -7, 3.5, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.fillRect(-2.5, -5, 2, 6)
        break
      case 'sniper':
        ctx.fillRect(-3, -2.5, 19, 5)
        ctx.fillStyle = '#78716c'
        ctx.fillRect(4, -4, 5, 8)
        ctx.fillStyle = color
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill()
        break
      case 'tesla': {
        ctx.rotate(-angle)
        ctx.fillStyle = '#475569'
        ctx.fillRect(-3, -10, 6, 10)
        const zap = Math.sin(performance.now() / 120) > 0
        ctx.fillStyle = zap ? '#bae6fd' : color
        ctx.beginPath(); ctx.arc(0, -11, 4.5, 0, Math.PI * 2); ctx.fill()
        break
      }
      case 'laser':
        ctx.fillRect(-2, -4, 15, 8)
        ctx.fillStyle = '#fecdd3'
        ctx.fillRect(11, -2, 5, 4)
        ctx.fillStyle = color
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill()
        break
    }
    ctx.restore()

    // level pips
    for (let i = 0; i < level; i++) {
      const a = Math.PI * 0.72 + i * (Math.PI * 1.56 / (MAX_LEVEL - 1))
      ctx.fillStyle = level >= MAX_LEVEL ? '#fde68a' : '#e2e8f0'
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 15, Math.sin(a) * 9 + 4, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawTower(ctx: CanvasRenderingContext2D, t: Tower) {
    // element glow aura under the tower (Kingdom Rush style)
    const auraKey = t.buffT > 0 ? '#fde68a' : t.def.color
    const aura = ctx.createRadialGradient(t.x, t.y + 2, 3, t.x, t.y + 2, 24)
    aura.addColorStop(0, auraKey + (t.buffT > 0 ? '66' : '3d'))
    aura.addColorStop(1, auraKey + '00')
    ctx.fillStyle = aura
    ctx.beginPath(); ctx.ellipse(t.x, t.y + 2, 24, 17, 0, 0, Math.PI * 2); ctx.fill()

    // place bounce-in
    let scale = 1
    if (t.spawnAnim > 0) {
      const p = 1 - t.spawnAnim / 0.35
      scale = p < 0.6 ? 0.4 + p : 1 + Math.sin((p - 0.6) / 0.4 * Math.PI) * 0.12
    }
    this.towerBody(ctx, t.x, t.y, t.def.color, t.type, t.level, t.angle, scale)

    // muzzle flash
    if (t.flash > 0 && !t.def.beam) {
      ctx.save()
      ctx.translate(t.x, t.y - 3)
      ctx.rotate(t.angle)
      ctx.globalCompositeOperation = 'lighter'
      const f = t.flash / 0.08
      const fg = ctx.createRadialGradient(14, 0, 0.5, 14, 0, 9 * f)
      fg.addColorStop(0, 'rgba(255,255,220,0.95)')
      fg.addColorStop(0.4, 'rgba(255,200,90,0.6)')
      fg.addColorStop(1, 'rgba(255,160,40,0)')
      ctx.fillStyle = fg
      ctx.beginPath(); ctx.arc(14, 0, 9 * f, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
  }

  // ─── hero ──────────────────────────────────────────────────────────────────
  private drawHero(ctx: CanvasRenderingContext2D, h: HeroUnit) {
    if (!this.inView(h.x, h.y)) return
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

    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath(); ctx.ellipse(2, 14, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill()
    if (!h.dead) {
      const aura = ctx.createRadialGradient(0, bob, 3, 0, bob, 24)
      aura.addColorStop(0, c + '55')
      aura.addColorStop(1, c + '00')
      ctx.fillStyle = aura
      ctx.beginPath(); ctx.arc(0, bob, 24, 0, Math.PI * 2); ctx.fill()
    }

    if (h.castAnim > 0) {
      ctx.fillStyle = c + '66'
      ctx.beginPath(); ctx.arc(0, bob - 2, 17 + h.castAnim * 14, 0, Math.PI * 2); ctx.fill()
    }
    if (h.attackAnim > 0) {
      ctx.strokeStyle = c
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(h.facing * 8, bob)
      ctx.lineTo(h.facing * 17, bob - 8 - h.attackAnim * 14)
      ctx.stroke()
    }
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
    const r = 13
    const img = this.heroImg
    if (h.dead) ctx.filter = 'grayscale(1)'
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save()
      ctx.beginPath(); ctx.arc(0, bob - 2, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip()
      const side = img.naturalWidth
      ctx.drawImage(img, 0, 0, side, side, -r, bob - 2 - r, r * 2, r * 2)
      ctx.restore()
    } else {
      ctx.fillStyle = c2
      ctx.beginPath(); ctx.arc(0, bob - 2, r, 0, Math.PI * 2); ctx.fill()
    }
    ctx.filter = 'none'
    ctx.strokeStyle = c
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.arc(0, bob - 2, r, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(0, bob - 2, r + 1.8, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()

    if (!h.dead) {
      ctx.save()
      ctx.translate(h.x, h.y)
      const w = 26
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.beginPath(); ctx.roundRect(-w / 2, -26, w, 3.5, 1.5); ctx.fill()
      ctx.fillStyle = '#4ade80'
      ctx.beginPath(); ctx.roundRect(-w / 2, -26, w * Math.max(0, h.hp / h.maxHp), 3.5, 1.5); ctx.fill()
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.beginPath(); ctx.roundRect(-w / 2, -21.5, w, 2.5, 1); ctx.fill()
      ctx.fillStyle = '#60a5fa'
      ctx.beginPath(); ctx.roundRect(-w / 2, -21.5, w * (h.mana / h.maxMana), 2.5, 1); ctx.fill()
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

  // ─── projectiles (with motion trails) ──────────────────────────────────────
  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
    // trail
    const speed = Math.hypot(p.vx, p.vy)
    if (speed > 1) {
      const len = Math.min(26, speed * 0.055)
      const tx = p.x - (p.vx / speed) * len
      const ty = p.y - (p.vy / speed) * len
      const trailColor: Record<string, string> = {
        arrow: '#e7e5e4', cannonball: '#a8a29e', fireball: '#fb923c', ice: '#a5f3fc',
        poison: '#a3e635', magic: '#c4b5fd', spirit: '#86efac', lance: '#bae6fd',
      }
      const grad = ctx.createLinearGradient(tx, ty, p.x, p.y)
      grad.addColorStop(0, trailColor[p.kind] + '00')
      grad.addColorStop(1, trailColor[p.kind] + '90')
      ctx.strokeStyle = grad
      ctx.lineWidth = p.kind === 'fireball' || p.kind === 'cannonball' ? 4 : 2.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }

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
      if (!this.inView(p.x, p.y, 30)) continue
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
