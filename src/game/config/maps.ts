import type { MapDef } from '../types'

export const TILE = 40
export const GRID_W = 30
export const GRID_H = 17
export const MAP_W = GRID_W * TILE   // 1200
export const MAP_H = GRID_H * TILE   // 680

// Waypoints are grid coordinates; the path is the polyline through tile centers.
export const MAPS: MapDef[] = [
  {
    id: 'verdant',
    name: 'Verdant Vale',
    desc: 'A winding meadow road through the fairy woodlands of Pau.',
    unlockBestWave: 0,
    waypoints: [
      [-1, 3], [5, 3], [5, 9], [11, 9], [11, 3], [18, 3], [18, 12], [8, 12],
      [8, 15], [24, 15], [24, 7], [30, 7],
    ],
    theme: {
      grass1: '#2f6b33', grass2: '#356f38', path: '#b08d57', pathEdge: '#8a6a3d',
      deco: '#3d8a44', crystal: '#8ff0a4',
    },
  },
  {
    id: 'twinrivers',
    name: 'Twin Rivers',
    desc: "Crystal waterways carve Stef's guarded valley into a maze.",
    unlockBestWave: 15,
    waypoints: [
      [-1, 13], [4, 13], [4, 4], [10, 4], [10, 13], [15, 13], [15, 4],
      [21, 4], [21, 13], [26, 13], [26, 8], [30, 8],
    ],
    theme: {
      grass1: '#25555e', grass2: '#2a5f66', path: '#9db4c0', pathEdge: '#6f8794',
      deco: '#2e7f86', crystal: '#7dd3fc',
    },
  },
  {
    id: 'spiral',
    name: 'Crystal Spiral',
    desc: "The Umbral Tyrant's siege road spirals into Chim's crystal bastion.",
    unlockBestWave: 30,
    waypoints: [
      [-1, 1], [27, 1], [27, 15], [3, 15], [3, 5], [22, 5], [22, 11],
      [8, 11], [8, 8], [30, 8],
    ],
    theme: {
      grass1: '#4a3a55', grass2: '#514060', path: '#8f7a5a', pathEdge: '#6b5a42',
      deco: '#63498a', crystal: '#d8b4fe',
    },
  },
]

export function getMap(id: string): MapDef {
  return MAPS.find(m => m.id === id) ?? MAPS[0]
}
