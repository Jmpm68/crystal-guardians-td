import { useStore } from '../state/store'
import { audio } from '../game/engine/Audio'
import BackButton from './BackButton'

export default function SettingsScreen() {
  const settings = useStore(s => s.progress.settings)
  const setSettings = useStore(s => s.setSettings)

  return (
    <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-gradient-to-b from-[#0b1020] to-[#141b36] p-6">
      <BackButton to="menu" />
      <h1 className="font-fantasy mt-6 text-3xl font-bold text-amber-300">Settings</h1>

      <div className="flex w-full max-w-md flex-col gap-3">
        <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
          <div className="mb-3 text-sm font-bold text-slate-200">🔊 Audio</div>
          <label className="mb-3 flex items-center gap-3 text-sm">
            <span className="w-16 text-slate-300">Music</span>
            <input type="range" min={0} max={1} step={0.05} value={settings.musicVol}
              onChange={e => {
                const v = Number(e.target.value)
                setSettings({ musicVol: v })
                audio.setVolumes(v, settings.sfxVol)
              }}
              className="flex-1 accent-amber-400" />
            <span className="w-10 text-right text-xs text-slate-400">{Math.round(settings.musicVol * 100)}%</span>
          </label>
          <label className="flex items-center gap-3 text-sm">
            <span className="w-16 text-slate-300">SFX</span>
            <input type="range" min={0} max={1} step={0.05} value={settings.sfxVol}
              onChange={e => {
                const v = Number(e.target.value)
                setSettings({ sfxVol: v })
                audio.setVolumes(settings.musicVol, v)
                audio.play('coin')
              }}
              className="flex-1 accent-amber-400" />
            <span className="w-10 text-right text-xs text-slate-400">{Math.round(settings.sfxVol * 100)}%</span>
          </label>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
          <div className="mb-2 text-sm font-bold text-slate-200">🎮 Gameplay</div>
          <Toggle label="Auto-start next wave" value={settings.autoStart} onChange={v => setSettings({ autoStart: v })} />
          <Toggle label="Screen shake" value={settings.screenShake} onChange={v => setSettings({ screenShake: v })} />
          <Toggle label="Show FPS counter" value={settings.showFps} onChange={v => setSettings({ showFps: v })} />
          <Toggle label="Show range previews" value={settings.showRanges} onChange={v => setSettings({ showRanges: v })} />
          <Toggle label="Edge scrolling (pan camera at screen edge)" value={settings.edgeScroll} onChange={v => setSettings({ edgeScroll: v })} />
        </div>

        <div className="rounded-xl border border-rose-500/30 bg-slate-900/70 p-4">
          <div className="mb-2 text-sm font-bold text-rose-300">⚠️ Danger Zone</div>
          <button
            onClick={() => {
              if (confirm('Erase ALL progress, statistics and achievements? This cannot be undone.')) {
                localStorage.removeItem('crystal-guardians-save-v1')
                location.reload()
              }
            }}
            className="w-full rounded-lg border border-rose-500/50 bg-rose-500/10 px-4 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20">
            Reset All Progress
          </button>
        </div>
      </div>
    </div>
  )
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => { audio.play('click'); onChange(!value) }}
      className="flex w-full items-center justify-between py-2 text-sm">
      <span className="text-slate-300">{label}</span>
      <span className={`relative h-5 w-10 rounded-full transition ${value ? 'bg-amber-400' : 'bg-slate-700'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${value ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}
