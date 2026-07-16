import { MAP_H, MAP_W } from '../config/maps'
import { clamp } from './utils'

/**
 * Smooth 2D camera over the battlefield.
 *
 * - `zoom` is relative to "whole map exactly fits the canvas" (the canvas
 *   element keeps the map's aspect ratio, so 1.0 shows the full map).
 * - Current values ease toward target values every frame, giving smooth
 *   acceleration/deceleration for pans and zoom transitions.
 * - The view is always clamped inside the map, so empty space beyond the
 *   terrain is never visible. Bounds derive from MAP_W/MAP_H automatically.
 */
export class Camera {
  static readonly MIN_ZOOM = 1.0
  static readonly MAX_ZOOM = 2.6
  static readonly DEFAULT_ZOOM = 1.45

  cx = MAP_W / 2
  cy = MAP_H / 2
  zoom = Camera.DEFAULT_ZOOM
  private tx = MAP_W / 2
  private ty = MAP_H / 2
  private tzoom = Camera.DEFAULT_ZOOM

  update(dt: number) {
    const kPan = Math.min(1, dt * 10)
    const kZoom = Math.min(1, dt * 8)
    this.cx += (this.tx - this.cx) * kPan
    this.cy += (this.ty - this.cy) * kPan
    this.zoom += (this.tzoom - this.zoom) * kZoom
    this.clampAll()
  }

  private clampAll() {
    const vw = MAP_W / this.tzoom, vh = MAP_H / this.tzoom
    this.tx = clamp(this.tx, vw / 2, MAP_W - vw / 2)
    this.ty = clamp(this.ty, vh / 2, MAP_H - vh / 2)
    const cvw = MAP_W / this.zoom, cvh = MAP_H / this.zoom
    this.cx = clamp(this.cx, cvw / 2, MAP_W - cvw / 2)
    this.cy = clamp(this.cy, cvh / 2, MAP_H - cvh / 2)
  }

  /** Pan the target by a world-space delta (keyboard / edge scrolling). */
  panBy(wx: number, wy: number) {
    this.tx += wx
    this.ty += wy
    this.clampAll()
  }

  /** 1:1 drag pan by a CSS-pixel delta (mouse/touch drag). */
  dragBy(dpx: number, dpy: number, rectW: number) {
    const s = (rectW / MAP_W) * this.zoom
    this.tx -= dpx / s; this.ty -= dpy / s
    this.cx -= dpx / s; this.cy -= dpy / s
    this.clampAll()
  }

  /** Zoom by a factor, keeping the world point under (px, py) anchored. */
  zoomAt(factor: number, px: number, py: number, rectW: number, rectH: number) {
    const s1 = (rectW / MAP_W) * this.tzoom
    const wx = this.tx + (px - rectW / 2) / s1
    const wy = this.ty + (py - rectH / 2) / s1
    this.tzoom = clamp(this.tzoom * factor, Camera.MIN_ZOOM, Camera.MAX_ZOOM)
    const s2 = (rectW / MAP_W) * this.tzoom
    this.tx = wx - (px - rectW / 2) / s2
    this.ty = wy - (py - rectH / 2) / s2
    this.clampAll()
  }

  zoomStep(factor: number, rectW: number, rectH: number) {
    this.zoomAt(factor, rectW / 2, rectH / 2, rectW, rectH)
  }

  reset() {
    this.tx = MAP_W / 2; this.ty = MAP_H / 2
    this.tzoom = Camera.DEFAULT_ZOOM
  }

  /** Convert canvas-relative CSS pixels to world coordinates. */
  screenToWorld(px: number, py: number, rectW: number, rectH: number) {
    const s = (rectW / MAP_W) * this.zoom
    return {
      x: this.cx + (px - rectW / 2) / s,
      y: this.cy + (py - rectH / 2) / s,
    }
  }

  /** Apply the camera transform to a canvas whose backing store is Vw×Vh. */
  apply(ctx: CanvasRenderingContext2D, Vw: number, Vh: number) {
    const s = (Vw / MAP_W) * this.zoom
    ctx.setTransform(s, 0, 0, s, Vw / 2 - this.cx * s, Vh / 2 - this.cy * s)
  }

  /** Currently visible world rectangle (for culling). */
  viewRect() {
    const vw = MAP_W / this.zoom, vh = MAP_H / this.zoom
    return { x: this.cx - vw / 2, y: this.cy - vh / 2, w: vw, h: vh }
  }
}
