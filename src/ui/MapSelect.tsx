import { useStore } from '../state/store'
import { MAPS } from '../game/config/maps'
import { audio } from '../game/engine/Audio'
import BackButton from './BackButton'

function MapPreview({ waypoints, theme }: { waypoints: [number, number][]; theme: { path: string; grass1: string } }) {
  const pts = waypoints.map(([x, y]) => `${(x / 30) * 100},${(y / 17) * 56}`).join(' ')
  return (
    <svg viewBox="0 0 100 56" className="h-28 w-full rounded-lg" style={{ background: theme.grass1 }}>
      <polyline points={pts} fill="none" stroke={theme.path} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={pts} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1" strokeDasharray="2 3" />
    </svg>
  )
}

export default function MapSelect() {
  const { setScreen, progress } = useStore()
  const selectedMap = useStore(s => s.selectedMap)

  return (
    <div className="flex h-full flex-col items-center gap-5 overflow-y-auto bg-gradient-to-b from-[#0b1020] to-[#141b36] p-6">
      <BackButton to="menu" />
      <h1 className="font-fantasy mt-6 text-3xl font-bold text-amber-300">Choose a Battlefield</h1>

      <div className="grid w-full max-w-4xl grid-cols-1 gap-4 md:grid-cols-3">
        {MAPS.map((m, i) => {
          const prevBest = i === 0 ? Infinity : (progress.bestWave[MAPS[i - 1].id] ?? 0)
          const locked = i > 0 && prevBest < m.unlockBestWave
          const best = progress.bestWave[m.id] ?? 0
          return (
            <button key={m.id} disabled={locked}
              onClick={() => {
                audio.play('click')
                useStore.setState({ selectedMap: m.id })
                setScreen('hero')
              }}
              className={`relative flex flex-col gap-2 rounded-2xl border-2 p-4 text-left transition active:scale-95 ${
                locked
                  ? 'cursor-not-allowed border-slate-700 bg-slate-900/60 opacity-60'
                  : selectedMap === m.id
                    ? 'border-amber-400 bg-slate-800/90 shadow-lg shadow-amber-500/20 hover:brightness-110'
                    : 'border-slate-600 bg-slate-800/70 hover:border-amber-400/60 hover:brightness-110'
              }`}>
              <MapPreview waypoints={m.waypoints} theme={m.theme} />
              <div className="text-lg font-bold text-slate-100">{m.name}</div>
              <div className="min-h-10 text-xs text-slate-400">{m.desc}</div>
              {locked ? (
                <div className="text-xs font-semibold text-rose-400">
                  🔒 Reach wave {m.unlockBestWave} on {MAPS[i - 1].name}
                </div>
              ) : (
                <div className="text-xs text-amber-300/90">
                  {best > 0 ? `Best: wave ${best}` : 'Not yet attempted'}
                </div>
              )}
            </button>
          )
        })}
      </div>
      <p className="max-w-xl text-center text-xs text-slate-500">
        Survive all 50 waves to claim victory — a boss commands every 10th wave. Endless mode awaits beyond.
      </p>
    </div>
  )
}
