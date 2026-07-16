import { create } from 'zustand'
import type {
  Difficulty, HeroId, Progress, Screen, Settings, Stats, TowerType,
} from '../game/types'
import { loadProgress, saveProgress } from '../game/engine/Save'

// HUD-facing mirror of live engine values (engine is the source of truth,
// synced ~12x per second to avoid re-render storms).
export interface HudState {
  gold: number
  lives: number
  wave: number
  waveState: 'idle' | 'spawning' | 'active' | 'done'
  enemiesAlive: number
  fps: number
  time: number
  speed: 1 | 2 | 4 | 8 | 16
  paused: boolean
  gameOver: 'victory' | 'defeat' | null
  endless: boolean
  // hero
  heroLevel: number
  heroXp: number
  heroXpNext: number
  heroHp: number
  heroMaxHp: number
  heroMana: number
  heroMaxMana: number
  heroUltCd: number
  heroUltReady: boolean
  heroDead: boolean
  heroRespawn: number
  talentPoints: number
  abilityCds: number[]
  ownedRelics: string[]
}

interface SelectedTowerInfo {
  id: number
  type: TowerType
  level: number
  kills: number
  dmgDealt: number
  invested: number
  targetMode: string
  x: number; y: number
}

interface GameStore {
  screen: Screen
  selectedMap: string
  selectedHero: HeroId
  difficulty: Difficulty
  progress: Progress
  hud: HudState
  buildType: TowerType | null
  selectedTower: SelectedTowerInfo | null
  heroSelected: boolean
  toasts: { id: number; title: string; desc: string; icon: string }[]
  heroSpeech: { text: string; t: number } | null

  setScreen: (s: Screen) => void
  setBuildType: (t: TowerType | null) => void
  setSettings: (patch: Partial<Settings>) => void
  updateProgress: (fn: (p: Progress) => void) => void
  pushToast: (title: string, desc: string, icon: string) => void
  dismissToast: (id: number) => void
}

const defaultHud: HudState = {
  gold: 0, lives: 0, wave: 0, waveState: 'idle', enemiesAlive: 0, fps: 60, time: 0,
  speed: 1, paused: false, gameOver: null, endless: false,
  heroLevel: 1, heroXp: 0, heroXpNext: 60, heroHp: 1, heroMaxHp: 1,
  heroMana: 0, heroMaxMana: 100, heroUltCd: 0, heroUltReady: false,
  heroDead: false, heroRespawn: 0, talentPoints: 0, abilityCds: [0, 0, 0],
  ownedRelics: [],
}

let toastId = 0

export const useStore = create<GameStore>((set, get) => ({
  screen: 'menu',
  selectedMap: 'verdant',
  selectedHero: 'angge',
  difficulty: 'normal',
  progress: loadProgress(),
  hud: { ...defaultHud },
  buildType: null,
  selectedTower: null,
  heroSelected: false,
  toasts: [],
  heroSpeech: null,

  setScreen: s => set({ screen: s }),
  setBuildType: t => set({ buildType: t, selectedTower: null, heroSelected: false }),
  setSettings: patch => {
    const p = get().progress
    const next = { ...p, settings: { ...p.settings, ...patch } }
    saveProgress(next)
    set({ progress: next })
  },
  updateProgress: fn => {
    const p = structuredClone(get().progress)
    fn(p)
    saveProgress(p)
    set({ progress: p })
  },
  pushToast: (title, desc, icon) => {
    const id = ++toastId
    set(s => ({ toasts: [...s.toasts, { id, title, desc, icon }].slice(-4) }))
    setTimeout(() => get().dismissToast(id), 4500)
  },
  dismissToast: id => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
}))

export type { Stats }
