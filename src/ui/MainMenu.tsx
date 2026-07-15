import { useStore } from '../state/store'
import { HERO_ORDER, HEROES } from '../game/config/heroes'
import { audio } from '../game/engine/Audio'

export default function MainMenu() {
  const setScreen = useStore(s => s.setScreen)
  const progress = useStore(s => s.progress)
  const best = progress.stats.highestWave

  const go = (screen: Parameters<typeof setScreen>[0]) => {
    audio.unlock()
    audio.play('click')
    setScreen(screen)
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-6 overflow-y-auto bg-gradient-to-b from-[#0b1020] via-[#141b36] to-[#0b1020] p-6">
      {/* starry backdrop */}
      <div className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(1.5px 1.5px at 20% 30%, #fff8, transparent), radial-gradient(1px 1px at 70% 20%, #fff6, transparent), radial-gradient(1.5px 1.5px at 40% 70%, #fff7, transparent), radial-gradient(1px 1px at 85% 60%, #fff5, transparent), radial-gradient(1px 1px at 10% 80%, #fff6, transparent)',
        }} />

      <div className="fade-up text-center">
        <div className="font-fantasy bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 bg-clip-text text-5xl font-bold text-transparent drop-shadow md:text-7xl">
          Crystal Guardians
        </div>
        <div className="mt-2 text-sm uppercase tracking-[0.4em] text-sky-300/80 md:text-base">
          Tower Defense
        </div>
      </div>

      {/* the six canonical heroes */}
      <div className="fade-up flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: '0.1s' }}>
        {HERO_ORDER.map(id => {
          const h = HEROES[id]
          return (
            <div key={id} className="group relative">
              <img src={h.portrait} alt={`${h.name} — ${h.title}`}
                className="h-20 w-16 rounded-lg border-2 object-cover object-top shadow-lg transition-transform group-hover:scale-110 md:h-28 md:w-20"
                style={{ borderColor: h.color }} />
              <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-slate-900/90 px-1.5 text-[10px] font-bold"
                style={{ color: h.color }}>
                {h.name}
              </div>
            </div>
          )
        })}
      </div>

      <div className="fade-up flex w-full max-w-xs flex-col gap-2.5" style={{ animationDelay: '0.2s' }}>
        <button onClick={() => go('maps')}
          className="rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 px-6 py-3.5 text-lg font-bold text-slate-900 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95">
          ⚔️ Play
        </button>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => go('achievements')}
            className="rounded-xl border border-slate-600 bg-slate-800/80 px-4 py-2.5 font-semibold transition hover:bg-slate-700 active:scale-95">
            🏆 Achievements
          </button>
          <button onClick={() => go('stats')}
            className="rounded-xl border border-slate-600 bg-slate-800/80 px-4 py-2.5 font-semibold transition hover:bg-slate-700 active:scale-95">
            📊 Statistics
          </button>
          <button onClick={() => go('settings')}
            className="rounded-xl border border-slate-600 bg-slate-800/80 px-4 py-2.5 font-semibold transition hover:bg-slate-700 active:scale-95">
            ⚙️ Settings
          </button>
          <button onClick={() => go('howto')}
            className="rounded-xl border border-slate-600 bg-slate-800/80 px-4 py-2.5 font-semibold transition hover:bg-slate-700 active:scale-95">
            📖 How to Play
          </button>
        </div>
      </div>

      {best > 0 && (
        <div className="fade-up text-sm text-slate-400" style={{ animationDelay: '0.3s' }}>
          Highest wave reached: <span className="font-bold text-amber-300">{best}</span>
          {' · '}Achievements: <span className="font-bold text-amber-300">{progress.achievements.length}/32</span>
        </div>
      )}
      <div className="text-xs text-slate-500">Defend the realm with Angge, JM, Stef, Chim, Pau & AC</div>
    </div>
  )
}
