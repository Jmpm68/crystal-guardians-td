import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { Engine } from '../game/engine/Engine'
import { Renderer } from '../game/engine/Renderer'
import { useStore } from '../state/store'
import { MAP_H, MAP_W, TILE } from '../game/config/maps'
import { MAX_LEVEL, TOWERS, TOWER_ORDER, upgradeCost } from '../game/config/towers'
import { HEROES, RELICS, TALENTS } from '../game/config/heroes'
import { ENEMIES } from '../game/config/enemies'
import { FINAL_WAVE, wavePreview } from '../game/config/waves'
import { audio } from '../game/engine/Audio'
import { formatNum, formatTime } from '../game/engine/utils'
import type { HeroTalents, TargetMode, TowerType } from '../game/types'

// Engine singleton for the active battle (recreated on restart).
let engine: Engine | null = null
export function getEngine() { return engine }

export default function GameScreen() {
  const [session, restart] = useReducer(x => x + 1, 0)
  return <Battle key={session} onRestart={() => restart()} />
}

function Battle({ onRestart }: { onRestart: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { selectedMap, selectedHero, difficulty } = useStore.getState()
  const setScreen = useStore(s => s.setScreen)
  const hud = useStore(s => s.hud)
  const buildType = useStore(s => s.buildType)
  const settings = useStore(s => s.progress.settings)
  const [selTowerId, setSelTowerId] = useState<number | null>(null)
  const [heroSel, setHeroSel] = useState(false)
  const [, forceTick] = useReducer(x => x + 1, 0)

  // engine + render loop lifecycle
  useEffect(() => {
    const eng = new Engine(selectedMap, selectedHero, difficulty)
    engine = eng
    ;(window as unknown as { __eng?: Engine }).__eng = eng
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const renderer = new Renderer(eng)
    audio.startMusic()
    let raf = 0
    let last = performance.now()

    const loop = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      eng.tick(dt)
      // resize backing store to element size
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      const scale = (w * dpr) / MAP_W
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, MAP_W, MAP_H)
      renderer.render(ctx)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      audio.stopMusic()
      eng.destroy()
      if (engine === eng) engine = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // keep engine selection flags in sync for range previews
  useEffect(() => {
    if (!engine) return
    engine.pendingBuild = buildType
    engine.selectedTowerId = selTowerId
    engine.heroSelected = heroSel
  }, [buildType, selTowerId, heroSel])

  // slow tick so side panels tracking live engine objects stay fresh
  useEffect(() => {
    const t = setInterval(() => forceTick(), 300)
    return () => clearInterval(t)
  }, [])

  const toLogical = (ev: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current!
    const r = canvas.getBoundingClientRect()
    return {
      x: ((ev.clientX - r.left) / r.width) * MAP_W,
      y: ((ev.clientY - r.top) / r.height) * MAP_H,
    }
  }

  const onPointerMove = (ev: React.PointerEvent) => {
    if (!engine) return
    const { x, y } = toLogical(ev)
    engine.hoverTile = buildType
      ? { gx: Math.floor(x / TILE), gy: Math.floor(y / TILE) }
      : null
  }

  const onPointerDown = (ev: React.PointerEvent) => {
    if (!engine || engine.gameOver) return
    audio.unlock()
    const { x, y } = toLogical(ev)
    const gx = Math.floor(x / TILE), gy = Math.floor(y / TILE)

    // build mode
    if (buildType) {
      engine.hoverTile = { gx, gy }
      const placed = engine.tryPlaceTower(buildType, gx, gy)
      if (!placed) {
        if (engine.gold < TOWERS[buildType].cost) {
          engine.particles.text(x, y, 'Not enough gold!', '#f87171', 14)
        } else {
          useStore.getState().setBuildType(null)
        }
      }
      return
    }

    // hero move order
    if (heroSel && engine.hero && !engine.hero.dead) {
      const h = engine.hero
      const dh = (h.x - x) ** 2 + (h.y - y) ** 2
      if (dh > 26 * 26) {
        h.moveTo(x, y)
        engine.particles.spawn({ x, y, life: 0.4, size: 12, color: h.def.color, kind: 'ring' })
        return
      }
    }

    // select hero?
    if (engine.hero && (engine.hero.x - x) ** 2 + (engine.hero.y - y) ** 2 < 24 * 24) {
      setHeroSel(true)
      setSelTowerId(null)
      audio.play('click')
      return
    }
    // select tower?
    const t = engine.towerMgr.towerAt(gx, gy)
    if (t) {
      setSelTowerId(t.id)
      setHeroSel(false)
      audio.play('click')
      return
    }
    setSelTowerId(null)
    setHeroSel(false)
  }

  const hero = HEROES[selectedHero]
  const eng = engine
  const selTower = eng && selTowerId !== null ? eng.towerMgr.byId(selTowerId) : undefined
  if (selTowerId !== null && !selTower) setSelTowerId(null)

  const canStart = hud.waveState === 'idle' || hud.waveState === 'done'
  const nextWave = hud.wave + 1
  const showPanel = selTower || heroSel

  return (
    <div className="flex h-full flex-col bg-[#0b1020]">
      {/* ── top HUD bar ── */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-sm">
        <div className="flex items-center gap-3 md:gap-5">
          <span className="font-bold text-amber-300">💰 {formatNum(hud.gold)}</span>
          <span className={`font-bold ${hud.lives <= 5 ? 'text-rose-400' : 'text-rose-300'}`}>❤️ {hud.lives}</span>
          <span className="font-bold text-sky-300">
            🌊 {hud.wave}{!hud.endless && <span className="text-slate-500">/{FINAL_WAVE}</span>}
            {hud.endless && <span className="ml-1 rounded bg-fuchsia-500/30 px-1 text-[10px] text-fuchsia-300">ENDLESS</span>}
          </span>
          <span className="hidden text-slate-400 sm:inline">👾 {hud.enemiesAlive}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="hidden sm:inline">⏱ {formatTime(hud.time)}</span>
          {settings.showFps && <span className={hud.fps < 50 ? 'text-rose-400' : ''}>{hud.fps} FPS</span>}
          <button onClick={() => { audio.play('click'); eng?.setPaused(true) }}
            className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-700">
            ⏸
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* ── left: tower build bar ── */}
        <div className="scroll-thin z-10 flex w-16 flex-col gap-1.5 overflow-y-auto border-r border-slate-800 bg-slate-900/90 p-1.5 md:w-20">
          {TOWER_ORDER.map(tt => {
            const def = TOWERS[tt]
            const afford = hud.gold >= def.cost
            const active = buildType === tt
            return (
              <button key={tt}
                onClick={() => {
                  audio.play('click')
                  useStore.getState().setBuildType(active ? null : tt)
                  setSelTowerId(null); setHeroSel(false)
                }}
                title={`${def.name} — ${def.desc}`}
                className={`flex flex-col items-center rounded-lg border p-1 transition active:scale-95 ${
                  active
                    ? 'border-amber-400 bg-amber-400/20'
                    : afford
                      ? 'border-slate-600 bg-slate-800 hover:border-slate-400'
                      : 'border-slate-700 bg-slate-800/50 opacity-50'
                }`}>
                <span className="text-xl md:text-2xl">{def.icon}</span>
                <span className={`text-[10px] font-bold ${afford ? 'text-amber-300' : 'text-rose-400'}`}>{def.cost}</span>
              </button>
            )
          })}
        </div>

        {/* ── canvas ── */}
        <div className="relative flex min-w-0 flex-1 items-center justify-center bg-black/40 p-1">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerLeave={() => { if (engine) engine.hoverTile = null }}
            className="max-h-full w-full rounded-lg shadow-2xl"
            style={{ aspectRatio: `${MAP_W}/${MAP_H}`, maxWidth: `calc((100vh - 160px) * ${MAP_W / MAP_H})`, touchAction: 'none' }}
          />
          {/* hero speech bubble */}
          {eng?.heroSpeech && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-slate-600 bg-slate-900/90 px-4 py-1.5 text-xs italic text-slate-200">
              {eng.heroSpeech.text}
            </div>
          )}
          {/* build hint */}
          {buildType && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-1 text-xs text-amber-200">
              Tap a free tile to build {TOWERS[buildType].name} · tap button again to cancel
            </div>
          )}
        </div>

        {/* ── right: contextual info panel ── */}
        {showPanel && (
          <div className="scroll-thin absolute inset-x-0 bottom-0 z-20 max-h-[55%] overflow-y-auto border-t border-slate-700 bg-slate-900/95 p-3 backdrop-blur md:static md:max-h-none md:w-64 md:border-l md:border-t-0">
            {selTower && eng && (
              <TowerPanel
                tower={selTower} eng={eng} gold={hud.gold}
                onClose={() => setSelTowerId(null)}
                onSold={() => setSelTowerId(null)}
              />
            )}
            {heroSel && eng?.hero && (
              <HeroPanel eng={eng} onClose={() => setHeroSel(false)} />
            )}
          </div>
        )}
      </div>

      {/* ── bottom action bar ── */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-800 bg-slate-900/90 px-2 py-1.5">
        <div className="flex items-center gap-1.5">
          <button
            disabled={!canStart || !!hud.gameOver}
            onClick={() => { audio.unlock(); eng?.startWave() }}
            className={`rounded-xl px-3 py-2 text-sm font-bold transition active:scale-95 md:px-5 ${
              canStart && !hud.gameOver
                ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-900 shadow shadow-emerald-500/30 hover:brightness-110'
                : 'cursor-not-allowed bg-slate-800 text-slate-500'
            }`}>
            ▶ Wave {Math.min(nextWave, hud.endless ? nextWave : FINAL_WAVE)}
          </button>
          <button
            onClick={() => {
              audio.play('click')
              useStore.getState().setSettings({ autoStart: !settings.autoStart })
              if (eng) eng.autoStart = !settings.autoStart
            }}
            className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition active:scale-95 ${
              settings.autoStart ? 'border-emerald-400 bg-emerald-400/20 text-emerald-300' : 'border-slate-600 bg-slate-800 text-slate-400'
            }`}>
            AUTO
          </button>
          <button
            onClick={() => {
              audio.play('click')
              const next = hud.speed === 1 ? 2 : hud.speed === 2 ? 4 : 1
              eng?.setSpeed(next)
            }}
            className="rounded-xl border border-slate-600 bg-slate-800 px-2.5 py-2 text-xs font-bold text-sky-300 transition hover:bg-slate-700 active:scale-95">
            {hud.speed}x ⏩
          </button>
        </div>

        {/* next wave preview */}
        {canStart && !hud.gameOver && (
          <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 lg:flex">
            <span>Next:</span>
            {wavePreview(nextWave).slice(0, 5).map(g => (
              <span key={g.type} className="rounded bg-slate-800 px-1.5 py-0.5"
                title={ENEMIES[g.type].name}
                style={{ color: ENEMIES[g.type].color }}>
                {g.count}× {ENEMIES[g.type].name.split(' ')[1] ?? ENEMIES[g.type].name}
              </span>
            ))}
          </div>
        )}

        {/* hero quick bar + ultimate */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => { setHeroSel(true); setSelTowerId(null); useStore.getState().setBuildType(null); audio.play('click') }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-2 py-1 transition hover:bg-slate-700 active:scale-95">
            <img src={hero.portrait} alt={hero.name} className="h-7 w-7 rounded-full border object-cover object-top" style={{ borderColor: hero.color }} />
            <div className="hidden text-left sm:block">
              <div className="text-[11px] font-bold leading-none" style={{ color: hero.color }}>
                {hero.name} <span className="text-slate-400">Lv{hud.heroLevel}</span>
              </div>
              <div className="mt-0.5 h-1 w-14 overflow-hidden rounded bg-slate-700">
                <div className="h-full bg-sky-400" style={{ width: `${(hud.heroMana / hud.heroMaxMana) * 100}%` }} />
              </div>
            </div>
            {hud.talentPoints > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-900">+{hud.talentPoints}</span>
            )}
          </button>
          <button
            disabled={!hud.heroUltReady}
            onClick={() => { audio.unlock(); eng?.castUltimate() }}
            title={`${hero.ultimate.name} — ${hero.ultimate.desc}`}
            className={`rounded-xl px-3 py-2 text-lg transition active:scale-95 ${
              hud.heroUltReady
                ? 'ult-ready bg-gradient-to-b from-amber-300 to-amber-500 text-slate-900'
                : 'bg-slate-800 text-slate-600'
            }`}>
            {hero.ultimate.icon}
            {!hud.heroUltReady && hud.heroUltCd > 0 && (
              <span className="ml-1 align-middle text-[10px] font-bold">{Math.ceil(hud.heroUltCd)}s</span>
            )}
          </button>
        </div>
      </div>

      {/* ── overlays ── */}
      {hud.paused && !hud.gameOver && (
        <Overlay title="⏸ Paused">
          <MenuButton onClick={() => eng?.setPaused(false)} primary>Resume</MenuButton>
          <VolumeSliders />
          <MenuButton onClick={onRestart}>🔄 Restart Battle</MenuButton>
          <MenuButton onClick={() => setScreen('menu')}>🚪 Quit to Menu</MenuButton>
        </Overlay>
      )}
      {hud.gameOver === 'victory' && (
        <Overlay title="🏆 Victory!" subtitle={`The realm stands! ${hero.name} the ${hero.title} prevails on ${DIFF_LABEL[difficulty]}.`}>
          <SummaryRow />
          <MenuButton onClick={() => eng?.continueEndless()} primary>♾️ Continue — Endless Mode</MenuButton>
          <MenuButton onClick={onRestart}>🔄 Play Again</MenuButton>
          <MenuButton onClick={() => setScreen('menu')}>🚪 Main Menu</MenuButton>
        </Overlay>
      )}
      {hud.gameOver === 'defeat' && (
        <Overlay title="💀 Defeat" subtitle={`The Shadow Legion breaks through at wave ${hud.wave}...`}>
          <SummaryRow />
          <MenuButton onClick={onRestart} primary>🔄 Try Again</MenuButton>
          <MenuButton onClick={() => setScreen('menu')}>🚪 Main Menu</MenuButton>
        </Overlay>
      )}
    </div>
  )
}

const DIFF_LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' } as const

// ── overlay helpers ──────────────────────────────────────────────────────────
function Overlay({ title, subtitle, children }: {
  title: string; subtitle?: string; children: ReactNode
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="fade-up mx-4 flex w-full max-w-sm flex-col gap-2.5 rounded-2xl border border-slate-700 bg-slate-900/95 p-6 shadow-2xl">
        <div className="font-fantasy text-center text-3xl font-bold text-amber-300">{title}</div>
        {subtitle && <div className="text-center text-sm text-slate-300">{subtitle}</div>}
        {children}
      </div>
    </div>
  )
}

function MenuButton({ children, onClick, primary }: {
  children: ReactNode; onClick: () => void; primary?: boolean
}) {
  return (
    <button onClick={() => { audio.play('click'); onClick() }}
      className={`rounded-xl px-4 py-2.5 font-bold transition active:scale-95 ${
        primary
          ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-900 hover:brightness-110'
          : 'border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
      }`}>
      {children}
    </button>
  )
}

function SummaryRow() {
  const eng = getEngine()
  const hud = useStore(s => s.hud)
  if (!eng) return null
  return (
    <div className="grid grid-cols-3 gap-2 text-center text-xs">
      <div className="rounded-lg bg-slate-800 p-2">
        <div className="text-slate-400">Waves</div>
        <div className="text-lg font-bold text-sky-300">{hud.wave}</div>
      </div>
      <div className="rounded-lg bg-slate-800 p-2">
        <div className="text-slate-400">Time</div>
        <div className="text-lg font-bold text-slate-200">{formatTime(hud.time)}</div>
      </div>
      <div className="rounded-lg bg-slate-800 p-2">
        <div className="text-slate-400">Hero Level</div>
        <div className="text-lg font-bold text-amber-300">{hud.heroLevel}</div>
      </div>
    </div>
  )
}

function VolumeSliders() {
  const settings = useStore(s => s.progress.settings)
  const setSettings = useStore(s => s.setSettings)
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-slate-800/70 p-3 text-xs">
      <label className="flex items-center gap-2">
        <span className="w-12 text-slate-300">🎵 Music</span>
        <input type="range" min={0} max={1} step={0.05} value={settings.musicVol}
          onChange={e => {
            const v = Number(e.target.value)
            setSettings({ musicVol: v })
            audio.setVolumes(v, settings.sfxVol)
          }}
          className="flex-1 accent-amber-400" />
      </label>
      <label className="flex items-center gap-2">
        <span className="w-12 text-slate-300">🔊 SFX</span>
        <input type="range" min={0} max={1} step={0.05} value={settings.sfxVol}
          onChange={e => {
            const v = Number(e.target.value)
            setSettings({ sfxVol: v })
            audio.setVolumes(settings.musicVol, v)
            audio.play('click')
          }}
          className="flex-1 accent-amber-400" />
      </label>
    </div>
  )
}

// ── tower info panel ─────────────────────────────────────────────────────────
function TowerPanel({ tower, eng, gold, onClose, onSold }: {
  tower: NonNullable<ReturnType<Engine['towerMgr']['byId']>>
  eng: Engine; gold: number; onClose: () => void; onSold: () => void
}) {
  const def = tower.def
  const maxed = tower.level >= MAX_LEVEL
  const upCost = maxed ? 0 : upgradeCost(def, tower.level)
  const modes: TargetMode[] = ['first', 'strong', 'close']
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{def.icon}</span>
          <div>
            <div className="font-bold" style={{ color: def.color }}>{def.name}</div>
            <div className="text-[11px] text-slate-400">
              Level {tower.level}/{MAX_LEVEL} {maxed && <span className="text-amber-300">★ MAX</span>}
            </div>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-800">✕</button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <Info label="Damage" value={def.beam ? `${Math.round(eng.towerMgr.damage(tower))}/s ramp` : Math.round(eng.towerMgr.damage(tower))} />
        <Info label="Range" value={Math.round(eng.towerMgr.range(tower))} />
        <Info label="Type" value={def.dmgType} />
        <Info label="Targets Air" value={def.targetsAir ? 'Yes' : 'No'} />
        <Info label="Kills" value={tower.kills} />
        <Info label="Dmg Dealt" value={formatNum(tower.dmgDealt)} />
      </div>

      <div className="text-[11px] leading-snug text-slate-400">{def.desc}</div>
      <div className={`rounded-lg p-2 text-[11px] leading-snug ${maxed ? 'bg-amber-400/15 text-amber-200' : 'bg-slate-800 text-slate-400'}`}>
        <span className="font-bold">{maxed ? '★ ' : `Lv${MAX_LEVEL}: `}</span>{def.maxAbility}
      </div>

      {/* targeting */}
      <div className="flex items-center gap-1 text-[11px]">
        <span className="text-slate-400">Target:</span>
        {modes.map(m => (
          <button key={m}
            onClick={() => { eng.towerMgr.setTargetMode(tower, m); audio.play('click') }}
            className={`rounded px-2 py-0.5 font-semibold capitalize ${
              tower.targetMode === m ? 'bg-sky-500/30 text-sky-300' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}>
            {m}
          </button>
        ))}
      </div>

      <div className="mt-1 flex gap-2">
        {!maxed && (
          <button
            disabled={gold < upCost}
            onClick={() => eng.towerMgr.upgrade(tower)}
            className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold transition active:scale-95 ${
              gold >= upCost
                ? 'bg-gradient-to-b from-sky-400 to-sky-600 text-slate-900 hover:brightness-110'
                : 'cursor-not-allowed bg-slate-800 text-slate-500'
            }`}>
            ⬆ Upgrade ({upCost}💰)
          </button>
        )}
        <button
          onClick={() => { eng.towerMgr.sell(tower); onSold() }}
          className="rounded-xl border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20 active:scale-95">
          Sell ({Math.round(tower.invested * 0.7)}💰)
        </button>
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded bg-slate-800/80 px-2 py-1">
      <span className="text-slate-400">{label}: </span>
      <span className="font-semibold capitalize text-slate-100">{value}</span>
    </div>
  )
}

// ── hero panel ───────────────────────────────────────────────────────────────
function HeroPanel({ eng, onClose }: { eng: Engine; onClose: () => void }) {
  const hud = useStore(s => s.hud)
  const h = eng.hero!
  const def = h.def
  const [tab, setTab] = useState<'skills' | 'talents' | 'relics'>('skills')

  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src={def.portrait} alt={def.name} className="h-12 w-10 rounded-lg border object-cover object-top" style={{ borderColor: def.color }} />
          <div>
            <div className="font-bold" style={{ color: def.color }}>{def.name} <span className="text-xs text-slate-400">Lv {hud.heroLevel}</span></div>
            <div className="text-[10px] text-slate-400">{def.title} · {def.element}</div>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-800">✕</button>
      </div>

      {hud.heroDead ? (
        <div className="rounded-lg bg-rose-500/15 p-2 text-center text-xs text-rose-300">
          Fallen — returns in {Math.ceil(hud.heroRespawn)}s
        </div>
      ) : (
        <div className="text-[10px] text-slate-400">Tap the battlefield to order {def.name} to move.</div>
      )}

      <Bar label="HP" cur={hud.heroHp} max={hud.heroMaxHp} color="#4ade80" />
      <Bar label="MP" cur={hud.heroMana} max={hud.heroMaxMana} color="#60a5fa" />
      <Bar label="XP" cur={hud.heroXp} max={hud.heroXpNext} color="#c084fc" />

      <div className="flex gap-1 text-[11px]">
        {(['skills', 'talents', 'relics'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-2 py-1 font-bold capitalize ${
              tab === t ? 'bg-slate-700 text-slate-100' : 'bg-slate-800/60 text-slate-400'
            }`}>
            {t}{t === 'talents' && hud.talentPoints > 0 ? ` (+${hud.talentPoints})` : ''}
          </button>
        ))}
      </div>

      {tab === 'skills' && (
        <div className="flex flex-col gap-1.5">
          <SkillRow icon="🔰" name={def.passiveName} desc={def.passiveDesc} state="Passive" color={def.color} />
          {def.abilities.map((a, i) => {
            const locked = hud.heroLevel < a.unlockLevel
            const cd = hud.abilityCds[i]
            return (
              <SkillRow key={a.name} icon={a.icon} name={a.name} desc={a.desc} color={def.color}
                state={locked ? `Unlocks Lv${a.unlockLevel}` : cd > 0 ? `${Math.ceil(cd)}s` : `${a.mana} MP · auto`}
                dim={locked} />
            )
          })}
          <SkillRow icon={def.ultimate.icon} name={def.ultimate.name} desc={def.ultimate.desc} color="#fbbf24"
            state={hud.heroUltReady ? 'READY' : hud.heroUltCd > 0 ? `${Math.ceil(hud.heroUltCd)}s` : `${def.ultimate.mana} MP`} />
        </div>
      )}

      {tab === 'talents' && (
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] text-slate-400">
            {hud.talentPoints > 0 ? `${hud.talentPoints} point${hud.talentPoints > 1 ? 's' : ''} to spend — level up to earn more.` : 'Earn points by leveling up.'}
          </div>
          {TALENTS.map(t => (
            <div key={t.key} className="flex items-center gap-2 rounded-lg bg-slate-800/60 p-2">
              <span className="text-lg">{t.icon}</span>
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-100">{t.name} <span className="text-amber-300">{h.talents[t.key as keyof HeroTalents]}</span></div>
                <div className="text-[10px] text-slate-400">{t.desc}</div>
              </div>
              <button
                disabled={hud.talentPoints <= 0}
                onClick={() => h.spendTalent(t.key as keyof HeroTalents)}
                className={`rounded-lg px-2.5 py-1 text-sm font-bold ${
                  hud.talentPoints > 0
                    ? 'bg-amber-400 text-slate-900 hover:brightness-110 active:scale-95'
                    : 'bg-slate-800 text-slate-600'
                }`}>
                +
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'relics' && (
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] text-slate-400">Equip {def.name} with legendary gear using battle gold.</div>
          {RELICS.map(r => {
            const owned = hud.ownedRelics.includes(r.name)
            const afford = hud.gold >= r.cost
            return (
              <div key={r.name} className={`flex items-center gap-2 rounded-lg p-2 ${owned ? 'bg-emerald-500/10' : 'bg-slate-800/60'}`}>
                <span className="text-lg">{r.icon}</span>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-100">{r.name} <span className="text-[9px] font-normal text-slate-500">{r.slot}</span></div>
                  <div className="text-[10px] text-slate-400">{r.desc}</div>
                </div>
                {owned ? (
                  <span className="text-xs font-bold text-emerald-400">✓</span>
                ) : (
                  <button
                    disabled={!afford}
                    onClick={() => h.buyRelic(r.name)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                      afford ? 'bg-amber-400 text-slate-900 hover:brightness-110 active:scale-95' : 'bg-slate-800 text-slate-600'
                    }`}>
                    {r.cost}💰
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function SkillRow({ icon, name, desc, state, color, dim }: {
  icon: string; name: string; desc: string; state: string; color: string; dim?: boolean
}) {
  return (
    <div className={`flex items-start gap-2 rounded-lg bg-slate-800/60 p-2 ${dim ? 'opacity-50' : ''}`}>
      <span className="text-lg">{icon}</span>
      <div className="flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-bold text-slate-100">{name}</span>
          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
            style={{ background: color + '26', color }}>{state}</span>
        </div>
        <div className="text-[10px] leading-snug text-slate-400">{desc}</div>
      </div>
    </div>
  )
}

function Bar({ label, cur, max, color }: { label: string; cur: number; max: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-5 font-bold text-slate-400">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (cur / max) * 100)}%`, background: color }} />
      </div>
      <span className="w-16 text-right text-slate-400">{Math.floor(cur)}/{Math.floor(max)}</span>
    </div>
  )
}
