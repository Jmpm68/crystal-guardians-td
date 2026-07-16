import type { MapDef, MapFeature } from '../types'
import { GRID_H, GRID_W, TILE } from '../config/maps'
import { Path, seededRandom } from './utils'

/**
 * Terrain data layer — the build grid, independent of the artwork.
 *
 * Generates the map's decoration set deterministically (same map → same
 * scenery) and computes which tiles are blocked for building:
 *   - tiles on/near the road
 *   - designer-defined features from MapDef.features (water, rocks, crystals)
 *   - tiles occupied by large decorations (trees, rocks, stumps, logs, lanterns)
 * Small decorations (flowers, mushrooms, tufts) never block building.
 */

export type DecoKind =
  | 'bush' | 'tree' | 'rock' | 'flower' | 'mushroom' | 'stump' | 'log' | 'lantern'

export interface Deco {
  kind: DecoKind
  x: number
  y: number
  size: number
  variant: number      // 0..1, lets the renderer vary shape/color
  blocking: boolean
}

export interface TerrainData {
  decos: Deco[]                 // sorted by y for painter's-order rendering
  blocked: Set<number>          // tile keys that can never be built on
  featureTiles: Map<number, MapFeature['type']>
}

export const tileKey = (gx: number, gy: number) => gy * GRID_W + gx

const BLOCKING: Record<DecoKind, boolean> = {
  bush: false, tree: true, rock: true, flower: false,
  mushroom: false, stump: true, log: true, lantern: true,
}

export function buildTerrain(map: MapDef, path: Path): TerrainData {
  let seed = 7
  for (const ch of map.id) seed = seed * 31 + ch.charCodeAt(0)
  const rand = seededRandom(seed)

  const blocked = new Set<number>()
  const featureTiles = new Map<number, MapFeature['type']>()
  for (const f of map.features ?? []) {
    for (const [gx, gy] of f.tiles) {
      blocked.add(tileKey(gx, gy))
      featureTiles.set(tileKey(gx, gy), f.type)
    }
  }

  const decos: Deco[] = []
  const isFree = (x: number, y: number, margin: number) => {
    if (x < 14 || y < 14 || x > GRID_W * TILE - 14 || y > GRID_H * TILE - 14) return false
    if (path.distanceTo(x, y) < TILE * margin) return false
    const k = tileKey(Math.floor(x / TILE), Math.floor(y / TILE))
    return !featureTiles.has(k)
  }

  const tryPlace = (kind: DecoKind, count: number, margin: number, size: () => number) => {
    let placed = 0, guard = 0
    while (placed < count && guard++ < count * 12) {
      const x = rand() * GRID_W * TILE
      const y = rand() * GRID_H * TILE
      if (!isFree(x, y, margin)) continue
      // keep blocking props from stacking on the same tile
      const k = tileKey(Math.floor(x / TILE), Math.floor(y / TILE))
      if (BLOCKING[kind] && blocked.has(k)) continue
      decos.push({ kind, x, y, size: size(), variant: rand(), blocking: BLOCKING[kind] })
      if (BLOCKING[kind]) blocked.add(k)
      placed++
    }
  }

  tryPlace('tree', 14, 1.5, () => 13 + rand() * 7)
  tryPlace('bush', 22, 1.1, () => 6 + rand() * 5)
  tryPlace('rock', 10, 1.3, () => 5 + rand() * 5)
  tryPlace('stump', 4, 1.4, () => 6 + rand() * 3)
  tryPlace('log', 4, 1.5, () => 10 + rand() * 5)
  tryPlace('flower', 70, 0.75, () => 1.6 + rand() * 1.6)
  tryPlace('mushroom', 14, 0.9, () => 2 + rand() * 2)

  // lanterns flank the road near its start and end
  for (const t of [0.08, 0.5, 0.92]) {
    let guard = 0
    while (guard++ < 40) {
      const p = path.at(path.total * t + (rand() * 60 - 30))
      const a = rand() * Math.PI * 2
      const d = TILE * (1.1 + rand() * 0.5)
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d
      if (!isFree(x, y, 0.95)) continue
      const k = tileKey(Math.floor(x / TILE), Math.floor(y / TILE))
      if (blocked.has(k)) continue
      decos.push({ kind: 'lantern', x, y, size: 8, variant: rand(), blocking: true })
      blocked.add(k)
      break
    }
  }

  decos.sort((a, b) => a.y - b.y)
  return { decos, blocked, featureTiles }
}
