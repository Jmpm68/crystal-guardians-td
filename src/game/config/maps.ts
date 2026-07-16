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
      grass1: '#5a7d3a', grass2: '#61843f', path: '#d8c08a', pathEdge: '#a98f5e',
      deco: '#46702e', crystal: '#8ff0a4',
    },
    features: [
      { type: 'water', tiles: [[2, 0], [3, 0], [2, 1], [3, 1], [4, 1]] },
      { type: 'rocks', tiles: [[26, 2], [27, 2]] },
      { type: 'water', tiles: [[27, 12], [28, 12], [27, 13], [28, 13]] },
    ],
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
      grass1: '#3f7060', grass2: '#457767', path: '#c9c39b', pathEdge: '#96906c',
      deco: '#2e7f68', crystal: '#7dd3fc',
    },
    features: [
      { type: 'water', tiles: [[7, 8], [8, 8], [7, 9], [8, 9]] },
      { type: 'water', tiles: [[18, 8], [19, 8], [18, 9]] },
      { type: 'rocks', tiles: [[25, 2], [26, 2]] },
    ],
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
      grass1: '#5c4a6e', grass2: '#63517a', path: '#c0a878', pathEdge: '#8d7a56',
      deco: '#6d5390', crystal: '#d8b4fe',
    },
    features: [
      { type: 'crystals', tiles: [[12, 3], [13, 3]] },
      { type: 'crystals', tiles: [[12, 13], [13, 13]] },
      { type: 'rocks', tiles: [[25, 13], [26, 13]] },
    ],
  },
]

export function getMap(id: string): MapDef {
  return MAPS.find(m => m.id === id) ?? MAPS[0]
}
