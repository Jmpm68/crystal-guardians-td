import { useState } from 'react'
import { useStore } from '../state/store'
import { HERO_ORDER, HEROES } from '../game/config/heroes'
import { DIFFICULTY_CONFIG } from '../game/config/waves'
import type { Difficulty } from '../game/types'
import { audio } from '../game/engine/Audio'
import BackButton from './BackButton'

export default function HeroSelect() {
  const { setScreen } = useStore()
  const selectedHero = useStore(s => s.selectedHero)
  const difficulty = useStore(s => s.difficulty)
  const [detailId, setDetailId] = useState(selectedHero)
  const hero = HEROES[detailId]

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto bg-gradient-to-b from-[#0b1020] to-[#141b36] p-4 md:p-6">
      <BackButton to="maps" />
      <h1 className="font-fantasy mt-8 text-center text-3xl font-bold text-amber-300 md:mt-2">
        Choose Your Guardian
      </h1>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 lg:flex-row">
        {/* hero grid */}
        <div className="grid grid-cols-3 gap-3 lg:w-1/2">
          {HERO_ORDER.map(id => {
            const h = HEROES[id]
            const active = id === detailId
            return (
              <button key={id}
                onClick={() => {
                  audio.play('click')
                  setDetailId(id)
                  useStore.setState({ selectedHero: id })
                }}
                className={`relative overflow-hidden rounded-xl border-2 transition active:scale-95 ${
                  active ? 'shadow-lg' : 'border-slate-700 opacity-80 hover:opacity-100'
                }`}
                style={active ? { borderColor: h.color, boxShadow: `0 0 18px ${h.color}44` } : undefined}>
                <img src={h.portrait} alt={`${h.name} — ${h.title}`}
                  className="aspect-[3/4] w-full object-cover object-top" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-6 text-left">
                  <div className="text-sm font-bold" style={{ color: h.color }}>{h.name}</div>
                  <div className="text-[10px] text-slate-300">{h.title}</div>
                </div>
              </button>
            )
          })}
        </div>

        {/* hero details */}
        <div className="scroll-thin flex-1 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
          <div className="flex items-start gap-3">
            <img src={hero.portrait} alt={hero.name}
              className="h-24 w-20 rounded-lg border-2 object-cover object-top"
              style={{ borderColor: hero.color }} />
            <div>
              <div className="text-2xl font-bold" style={{ color: hero.color }}>
                {hero.name} <span className="text-base font-semibold text-slate-300">— {hero.title}</span>
              </div>
              <div className="text-xs text-slate-400">{hero.element} · {hero.role}</div>
              <div className="mt-1 text-xs italic text-slate-400">{hero.personality}</div>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-300">{hero.lore}</p>

          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
            <Stat label="HP" value={hero.hp} />
            <Stat label="Damage" value={hero.attackDamage} />
            <Stat label="Range" value={hero.range} />
            <Stat label="Crit" value={`${Math.round(hero.critChance * 100)}%`} />
          </div>

          <div className="mt-3 space-y-1.5">
            <Ability icon="🔰" name={hero.passiveName} desc={hero.passiveDesc} tag="Passive" color={hero.color} />
            {hero.abilities.map(a => (
              <Ability key={a.name} icon={a.icon} name={a.name} desc={a.desc}
                tag={a.unlockLevel > 1 ? `Lv ${a.unlockLevel}` : 'Skill'} color={hero.color} />
            ))}
            <Ability icon={hero.ultimate.icon} name={hero.ultimate.name} desc={hero.ultimate.desc} tag="ULTIMATE" color="#fbbf24" />
          </div>
        </div>
      </div>

      {/* difficulty + start */}
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 pb-2">
        <div className="flex gap-2">
          {(Object.keys(DIFFICULTY_CONFIG) as Difficulty[]).map(d => {
            const cfg = DIFFICULTY_CONFIG[d]
            return (
              <button key={d}
                onClick={() => { audio.play('click'); useStore.setState({ difficulty: d }) }}
                title={cfg.desc}
                className={`rounded-xl border-2 px-4 py-2 text-sm font-bold transition active:scale-95 ${
                  difficulty === d
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-400'
                }`}>
                {cfg.icon} {cfg.label}
              </button>
            )
          })}
        </div>
        <div className="text-center text-xs text-slate-400">{DIFFICULTY_CONFIG[difficulty].desc}</div>
        <button
          onClick={() => { audio.unlock(); audio.play('wave'); setScreen('game') }}
          className="w-full max-w-xs rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 px-6 py-3 text-lg font-bold text-slate-900 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95">
          🛡️ Begin the Defense
        </button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg bg-slate-800/80 p-2">
      <div className="text-slate-400">{label}</div>
      <div className="font-bold text-slate-100">{value}</div>
    </div>
  )
}

function Ability({ icon, name, desc, tag, color }: {
  icon: string; name: string; desc: string; tag: string; color: string
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-slate-800/60 p-2">
      <span className="text-xl">{icon}</span>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-100">{name}</span>
          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
            style={{ background: color + '33', color }}>{tag}</span>
        </div>
        <div className="text-[11px] text-slate-400">{desc}</div>
      </div>
    </div>
  )
}
