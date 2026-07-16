import type { Progress, Stats } from '../types'

const KEY = 'crystal-guardians-save-v1'

export function defaultStats(): Stats {
  return {
    enemiesKilled: 0, damageDealt: 0, goldEarned: 0, playTime: 0,
    towersBuilt: 0, upgradesBought: 0, towersSold: 0, ultimatesCast: 0,
    enemiesFrozen: 0, bossesKilled: 0, gamesWon: 0, gamesLost: 0,
    wavesCleared: 0, towerKills: {}, heroWins: {}, mapWins: {}, diffWins: {},
    highestWave: 0,
  }
}

export function defaultProgress(): Progress {
  return {
    bestWave: {},
    achievements: [],
    stats: defaultStats(),
    settings: {
      musicVol: 0.4, sfxVol: 0.7, autoStart: false,
      screenShake: true, showFps: true, showRanges: true,
      edgeScroll: false,
    },
  }
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultProgress()
    const parsed = JSON.parse(raw)
    const d = defaultProgress()
    return {
      ...d, ...parsed,
      stats: { ...d.stats, ...(parsed.stats ?? {}) },
      settings: { ...d.settings, ...(parsed.settings ?? {}) },
      bestWave: parsed.bestWave ?? {},
      achievements: parsed.achievements ?? [],
    }
  } catch {
    return defaultProgress()
  }
}

export function saveProgress(p: Progress): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* storage full / private mode */ }
}
