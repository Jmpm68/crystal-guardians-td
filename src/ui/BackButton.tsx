import { useStore } from '../state/store'
import { audio } from '../game/engine/Audio'
import type { Screen } from '../game/types'

export default function BackButton({ to }: { to: Screen }) {
  const setScreen = useStore(s => s.setScreen)
  return (
    <button
      onClick={() => { audio.play('click'); setScreen(to) }}
      className="absolute left-4 top-4 z-10 rounded-lg border border-slate-600 bg-slate-800/90 px-3 py-1.5 text-sm font-semibold transition hover:bg-slate-700 active:scale-95">
      ← Back
    </button>
  )
}
