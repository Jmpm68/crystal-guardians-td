import type { Vec } from '../types'
import { TILE } from '../config/maps'

export const dist2 = (ax: number, ay: number, bx: number, by: number): number => {
  const dx = ax - bx, dy = ay - by
  return dx * dx + dy * dy
}
export const dist = (ax: number, ay: number, bx: number, by: number): number =>
  Math.sqrt(dist2(ax, ay, bx, by))

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

export const tileCenter = (gx: number, gy: number): Vec =>
  ({ x: gx * TILE + TILE / 2, y: gy * TILE + TILE / 2 })

/** Path helper: polyline through waypoint tile centers with cumulative lengths. */
export class Path {
  pts: Vec[] = []
  private cum: number[] = []
  total = 0

  constructor(waypoints: [number, number][]) {
    this.pts = waypoints.map(([gx, gy]) => tileCenter(gx, gy))
    this.cum = [0]
    for (let i = 1; i < this.pts.length; i++) {
      this.total += dist(this.pts[i - 1].x, this.pts[i - 1].y, this.pts[i].x, this.pts[i].y)
      this.cum.push(this.total)
    }
  }

  /** Position at distance d along the path. */
  at(d: number): Vec {
    if (d <= 0) return { ...this.pts[0] }
    if (d >= this.total) return { ...this.pts[this.pts.length - 1] }
    let i = 1
    while (this.cum[i] < d) i++
    const t = (d - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1])
    return {
      x: lerp(this.pts[i - 1].x, this.pts[i].x, t),
      y: lerp(this.pts[i - 1].y, this.pts[i].y, t),
    }
  }

  /** Minimum distance from a point to the path polyline. */
  distanceTo(x: number, y: number): number {
    let best = Infinity
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1], b = this.pts[i]
      const abx = b.x - a.x, aby = b.y - a.y
      const len2 = abx * abx + aby * aby
      let t = len2 === 0 ? 0 : ((x - a.x) * abx + (y - a.y) * aby) / len2
      t = clamp(t, 0, 1)
      const d = dist2(x, y, a.x + abx * t, a.y + aby * t)
      if (d < best) best = d
    }
    return Math.sqrt(best)
  }
}

/** Simple seeded RNG for decorations (stable per map). */
export function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb color. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = clamp(((n >> 16) & 255) + amt, 0, 255)
  const g = clamp(((n >> 8) & 255) + amt, 0, 255)
  const b = clamp((n & 255) + amt, 0, 255)
  return `rgb(${r},${g},${b})`
}

export function formatNum(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k'
  return Math.round(n).toString()
}
