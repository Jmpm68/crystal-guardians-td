import type { ReactNode } from 'react'
import BackButton from './BackButton'
import { TOWERS, TOWER_ORDER } from '../game/config/towers'
import { ENEMIES } from '../game/config/enemies'
import type { EnemyType } from '../game/types'

const ENEMY_LIST: EnemyType[] = [
  'normal', 'fast', 'tank', 'flying', 'armored', 'ghost', 'regen',
  'splitter', 'shielded', 'elite', 'miniboss', 'boss',
]

export default function HowToScreen() {
  return (
    <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-gradient-to-b from-[#0b1020] to-[#141b36] p-6">
      <BackButton to="menu" />
      <h1 className="font-fantasy mt-6 text-3xl font-bold text-amber-300">How to Play</h1>

      <div className="flex w-full max-w-2xl flex-col gap-3 pb-8 text-sm leading-relaxed text-slate-300">
        <Section title="🎯 Goal">
          The Shadow Legion marches along the path toward your castle. Build towers on the grass
          to stop them — every enemy that reaches the castle costs lives. Survive all 50 waves to win,
          then keep going in Endless mode. A boss commands every 10th wave.
        </Section>

        <Section title="🦸 Your Hero">
          Deploy one of the six Guardians — Angge, JM, Stef, Chim, Pau or AC — before battle.
          Your hero fights automatically, casts skills on their own, and levels up from every kill.
          Select the hero (tap them or their portrait) to move them, spend talent points, and buy relics.
          The big glowing button unleashes their <b>Ultimate</b> when mana is full.
        </Section>

        <Section title="🏗️ Towers">
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {TOWER_ORDER.map(t => {
              const d = TOWERS[t]
              return (
                <div key={t} className="flex items-start gap-2 rounded-lg bg-slate-800/60 p-2">
                  <span className="text-lg">{d.icon}</span>
                  <div>
                    <div className="text-xs font-bold" style={{ color: d.color }}>{d.name} · {d.cost}💰</div>
                    <div className="text-[11px] text-slate-400">{d.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Each tower upgrades 5 times — the final level unlocks a unique ability. Selling refunds 70%.
          </p>
        </Section>

        <Section title="👾 Know Your Enemy">
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {ENEMY_LIST.map(t => {
              const d = ENEMIES[t]
              return (
                <div key={t} className="flex items-start gap-2 rounded-lg bg-slate-800/60 p-2">
                  <span className="mt-1 inline-block h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: d.color }} />
                  <div>
                    <div className="text-xs font-bold text-slate-200">{d.name}</div>
                    <div className="text-[11px] text-slate-400">{d.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </Section>

        <Section title="💡 Tips">
          <ul className="list-inside list-disc space-y-1 text-xs text-slate-400">
            <li>Physical damage is reduced by armor — Mage towers ignore it entirely.</li>
            <li>Cannon and Poison towers cannot hit flying enemies. Keep Archers or Teslas nearby.</li>
            <li>Ice slows stack beautifully with high-damage Snipers and Lasers.</li>
            <li>Burn and poison counter Troll Regrowers' regeneration.</li>
            <li>Position your hero at choke points — Angge and Pau also empower nearby towers.</li>
            <li>Gold spent on relics makes your hero dramatically stronger late game.</li>
          </ul>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
      <div className="mb-2 font-bold text-slate-100">{title}</div>
      {children}
    </div>
  )
}
