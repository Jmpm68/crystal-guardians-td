import { useStore } from '../state/store'

export default function Toasts() {
  const toasts = useStore(s => s.toasts)
  if (toasts.length === 0) return null
  return (
    <div className="pointer-events-none fixed right-3 top-14 z-50 flex flex-col gap-2">
      {toasts.map(t => (
        <div key={t.id}
          className="toast-in flex items-center gap-3 rounded-xl border border-amber-400/40 bg-slate-900/95 px-4 py-3 shadow-xl shadow-amber-500/10 backdrop-blur">
          <span className="text-2xl">{t.icon}</span>
          <div>
            <div className="text-sm font-bold text-amber-300">🏆 {t.title}</div>
            <div className="text-xs text-slate-300">{t.desc}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
