import { useStore } from '../state/store'
import { ACHIEVEMENTS } from '../game/config/achievements'
import BackButton from './BackButton'

export default function AchievementsScreen() {
  const progress = useStore(s => s.progress)
  const unlocked = new Set(progress.achievements)

  return (
    <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-gradient-to-b from-[#0b1020] to-[#141b36] p-6">
      <BackButton to="menu" />
      <h1 className="font-fantasy mt-6 text-3xl font-bold text-amber-300">Achievements</h1>
      <div className="text-sm text-slate-400">
        {unlocked.size} / {ACHIEVEMENTS.length} unlocked
      </div>
      <div className="grid w-full max-w-3xl grid-cols-1 gap-2 pb-6 sm:grid-cols-2">
        {ACHIEVEMENTS.map(a => {
          const got = unlocked.has(a.id)
          return (
            <div key={a.id}
              className={`flex items-center gap-3 rounded-xl border p-3 ${
                got
                  ? 'border-amber-400/40 bg-amber-400/10'
                  : 'border-slate-700 bg-slate-900/60 opacity-60'
              }`}>
              <span className={`text-2xl ${got ? '' : 'grayscale'}`}>{a.icon}</span>
              <div>
                <div className={`text-sm font-bold ${got ? 'text-amber-200' : 'text-slate-300'}`}>{a.name}</div>
                <div className="text-xs text-slate-400">{a.desc}</div>
              </div>
              {got && <span className="ml-auto text-amber-300">✓</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
