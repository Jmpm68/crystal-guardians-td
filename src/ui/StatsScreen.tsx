import { useStore } from '../state/store'
import { TOWERS } from '../game/config/towers'
import { formatNum, formatTime } from '../game/engine/utils'
import type { TowerType } from '../game/types'
import BackButton from './BackButton'

export default function StatsScreen() {
  const stats = useStore(s => s.progress.stats)

  const favEntry = Object.entries(stats.towerKills).sort((a, b) => b[1] - a[1])[0]
  const favTower = favEntry ? TOWERS[favEntry[0] as TowerType] : null

  const rows: [string, string | number][] = [
    ['Enemies Killed', formatNum(stats.enemiesKilled)],
    ['Damage Dealt', formatNum(stats.damageDealt)],
    ['Highest Wave', stats.highestWave],
    ['Gold Earned', formatNum(stats.goldEarned)],
    ['Play Time', formatTime(stats.playTime)],
    ['Favorite Tower', favTower ? `${favTower.icon} ${favTower.name} (${favEntry![1]} kills)` : '—'],
    ['Waves Cleared', stats.wavesCleared],
    ['Towers Built', stats.towersBuilt],
    ['Upgrades Bought', stats.upgradesBought],
    ['Bosses Slain', stats.bossesKilled],
    ['Ultimates Cast', stats.ultimatesCast],
    ['Enemies Frozen', stats.enemiesFrozen],
    ['Victories', stats.gamesWon],
    ['Defeats', stats.gamesLost],
  ]

  return (
    <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-gradient-to-b from-[#0b1020] to-[#141b36] p-6">
      <BackButton to="menu" />
      <h1 className="font-fantasy mt-6 text-3xl font-bold text-amber-300">Statistics</h1>
      <div className="grid w-full max-w-2xl grid-cols-2 gap-2 pb-6 md:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-center">
            <div className="text-xs text-slate-400">{label}</div>
            <div className="mt-1 text-lg font-bold text-slate-100">{value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
