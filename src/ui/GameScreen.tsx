import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { Engine } from '../game/engine/Engine'
import { Renderer } from '../game/engine/Renderer'
import { Camera } from '../game/engine/Camera'
import { useStore } from '../state/store'
import { MAP_H, MAP_W, TILE } from '../game/config/maps'
import { MAX_LEVEL, RARITY_COLORS, RARITY_LABELS, TOWERS, TOWER_ORDER, upgradeCost } from '../game/config/towers'
import { HEROES, RELICS, TALENTS } from '../game/config/heroes'
import { ENEMIES } from '../game/config/enemies'
import { FINAL_WAVE, wavePreview } from '../game/config/waves'
import { audio } from '../game/engine/Audio'
import { formatNum, formatTime } from '../game/engine/utils'
import type { HeroTalents, TargetMode, Tower, TowerType } from '../game/types'

// Engine singleton for the active battle (recreated on restart).
let engine: Engine | null = null
export function getEngine() { return engine }

const PAN_KEYS: Record<string, [number, number]> = {
  w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0],
  arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0],
}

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
  const [towerTip, setTowerTip] = useState<{ type: TowerType; y: number } | null>(null)
  const [panning, setPanning] = useState(false)
  const [panelMin, setPanelMin] = useState(false)
  const [, forceTick] = useReducer(x => x + 1, 0)

  const keysRef = useRef(new Set<string>())
  const dragRef = useRef<{ id: number; x: number; y: number; moved: boolean; tap: boolean } | null>(null)
  const touchesRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ dist: number; x: number; y: number } | null>(null)
  const mouseRef = useRef({ x: -1, y: -1, over: false })

  // ── engine + render loop lifecycle ──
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
      const rawDt = (now - last) / 1000
      last = now
      eng.tick(rawDt)

      // camera: keyboard pan + optional edge scrolling + easing
      const rect = canvas.getBoundingClientRect()
      let kx = 0, ky = 0
      for (const key of keysRef.current) {
        const v = PAN_KEYS[key]
        if (v) { kx += v[0]; ky += v[1] }
      }
      const edge = useStore.getState().progress.settings.edgeScroll
      if (edge && mouseRef.current.over && !dragRef.current) {
        const m = mouseRef.current
        const T = 26
        if (m.x < T) kx -= 1
        if (m.x > rect.width - T) kx += 1
        if (m.y < T) ky -= 1
        if (m.y > rect.height - T) ky += 1
      }
      if (kx !== 0 || ky !== 0) {
        const sp = (520 / eng.camera.zoom) * Math.min(rawDt, 0.05)
        eng.camera.panBy(kx * sp, ky * sp)
      }
      eng.camera.update(Math.min(rawDt, 0.05))

      // resize backing store to element size
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      renderer.render(ctx, canvas.width, canvas.height)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    // wheel routing (non-passive so we can prevent page scroll):
    //  - trackpad pinch (ctrl/meta wheel)  → zoom
    //  - trackpad two-finger scroll        → pan both axes
    //  - discrete mouse scroll wheel       → zoom (up = in, down = out)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const px = e.clientX - rect.left, py = e.clientY - rect.top
      if (e.ctrlKey || e.metaKey) {
        // macOS/Windows trackpad pinch gestures arrive as ctrl+wheel
        eng.camera.zoomAt(Math.pow(1.008, -e.deltaY), px, py, rect.width, rect.height)
        return
      }
      // touchpad heuristic: pixel-mode deltas that are small, have an X
      // component, or match Chrome's wheelDeltaY === -3 * deltaY signature
      const wdy = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
      const isTouchpad = e.deltaMode === 0 && (
        Math.abs(e.deltaX) > 0.5 ||
        Math.abs(e.deltaY) < 40 ||
        (typeof wdy === 'number' && wdy === -3 * e.deltaY)
      )
      if (e.shiftKey || isTouchpad) {
        const s = (rect.width / MAP_W) * eng.camera.zoom
        eng.camera.panBy(e.deltaX / s, e.deltaY / s)
        return
      }
      eng.camera.zoomAt(Math.pow(1.0018, -e.deltaY), px, py, rect.width, rect.height)
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (PAN_KEYS[k]) { keysRef.current.add(k); e.preventDefault() }
    }
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase())
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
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

  // On phones the info panel is a bottom sheet that covers the battlefield —
  // start it minimized when selecting the hero so move orders stay visible.
  useEffect(() => {
    if (heroSel) setPanelMin(window.innerWidth < 768)
  }, [heroSel])
  useEffect(() => {
    if (selTowerId !== null) setPanelMin(false)
  }, [selTowerId])

  const canvasPos = (ev: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { px: ev.clientX - r.left, py: ev.clientY - r.top, rw: r.width, rh: r.height }
  }
  const toWorld = (ev: { clientX: number; clientY: number }) => {
    if (!engine) return { x: 0, y: 0 }
    const { px, py, rw, rh } = canvasPos(ev)
    return engine.camera.screenToWorld(px, py, rw, rh)
  }

  /** Primary tap/click: build, order hero, or select. */
  const doTap = (ev: { clientX: number; clientY: number }) => {
    if (!engine || engine.gameOver) return
    audio.unlock()
    const { x, y } = toWorld(ev)
    if (x < 0 || y < 0 || x > MAP_W || y > MAP_H) return
    const gx = Math.floor(x / TILE), gy = Math.floor(y / TILE)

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
    if (heroSel && engine.hero && !engine.hero.dead) {
      const h = engine.hero
      if ((h.x - x) ** 2 + (h.y - y) ** 2 > 26 * 26) {
        h.moveTo(x, y)
        engine.particles.spawn({ x, y, life: 0.4, size: 12, color: h.def.color, kind: 'ring' })
        return
      }
    }
    if (engine.hero && (engine.hero.x - x) ** 2 + (engine.hero.y - y) ** 2 < 24 * 24) {
      setHeroSel(true); setSelTowerId(null); audio.play('click')
      return
    }
    const t = engine.towerMgr.towerAt(gx, gy)
    if (t) {
      setSelTowerId(t.id); setHeroSel(false); audio.play('click')
      return
    }
    setSelTowerId(null)
    setHeroSel(false)
  }

  const onPointerDown = (ev: React.PointerEvent) => {
    const canvas = canvasRef.current!
    const { px, py } = canvasPos(ev)
    if (ev.pointerType === 'touch') {
      touchesRef.current.set(ev.pointerId, { x: px, y: py })
      canvas.setPointerCapture(ev.pointerId)
      if (touchesRef.current.size === 2) {
        const [a, b] = [...touchesRef.current.values()]
        pinchRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        dragRef.current = null
      } else {
        dragRef.current = { id: ev.pointerId, x: px, y: py, moved: false, tap: true }
      }
      return
    }
    // mouse: ANY button drags the camera; a left press that doesn't move
    // beyond the tap threshold acts on release (build/select/order).
    if (ev.button === 0 || ev.button === 1 || ev.button === 2) {
      if (ev.button !== 0) ev.preventDefault()
      dragRef.current = { id: ev.pointerId, x: px, y: py, moved: false, tap: ev.button === 0 }
      canvas.setPointerCapture(ev.pointerId)
    }
  }

  const onPointerMove = (ev: React.PointerEvent) => {
    if (!engine) return
    const { px, py, rw, rh } = canvasPos(ev)
    mouseRef.current = { x: px, y: py, over: true }

    // hover tile for build ghost + tower hover indicators
    const w = engine.camera.screenToWorld(px, py, rw, rh)
    engine.hoverTile = (w.x >= 0 && w.y >= 0 && w.x < MAP_W && w.y < MAP_H)
      ? { gx: Math.floor(w.x / TILE), gy: Math.floor(w.y / TILE) }
      : null

    if (ev.pointerType === 'touch') {
      touchesRef.current.set(ev.pointerId, { x: px, y: py })
      if (pinchRef.current && touchesRef.current.size >= 2) {
        const [a, b] = [...touchesRef.current.values()]
        const dist = Math.hypot(a.x - b.x, a.y - b.y)
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
        const p = pinchRef.current
        if (p.dist > 0) engine.camera.zoomAt(dist / p.dist, mx, my, rw, rh)
        engine.camera.dragBy(mx - p.x, my - p.y, rw)
        pinchRef.current = { dist, x: mx, y: my }
        return
      }
    }
    const drag = dragRef.current
    if (drag && drag.id === ev.pointerId) {
      const dx = px - drag.x, dy = py - drag.y
      if (drag.tap && !drag.moved && Math.hypot(dx, dy) < 8) return
      if (!drag.moved) setPanning(true)
      drag.moved = true
      engine.camera.dragBy(dx, dy, rw)
      drag.x = px; drag.y = py
    }
  }

  const onPointerUp = (ev: React.PointerEvent) => {
    const drag = dragRef.current
    if (ev.pointerType === 'touch') {
      touchesRef.current.delete(ev.pointerId)
      if (touchesRef.current.size < 2) pinchRef.current = null
    }
    if (drag && drag.id === ev.pointerId) {
      if (drag.tap && !drag.moved) doTap(ev)
      dragRef.current = null
      setPanning(false)
    }
  }

  const zoomBtn = (factor: number) => {
    if (!engine) return
    const r = canvasRef.current!.getBoundingClientRect()
    engine.camera.zoomStep(factor, r.width, r.height)
    audio.play('click')
  }

  const hero = HEROES[selectedHero]
  const eng = engine
  const selTower = eng && selTowerId !== null ? eng.towerMgr.byId(selTowerId) : undefined
  if (selTowerId !== null && !selTower) setSelTowerId(null)

  const canStart = hud.waveState === 'idle' || hud.waveState === 'done'
  const nextWave = hud.wave + 1
  const isBossNext = nextWave % 10 === 0
  const showPanel = selTower || heroSel
  const ultDef = hero.ultimate
  const ultCdFrac = ultDef.cd > 0 ? Math.min(1, hud.heroUltCd / ultDef.cd) : 0

  return (
    <div className="flex h-full flex-col bg-[#0b1020]" onContextMenu={e => e.preventDefault()}>
      {/* ══ TOP HUD BAR ══ */}
      <div className="flex items-center justify-between gap-2 border-b border-amber-950/60 bg-gradient-to-b from-slate-800/95 to-slate-900/95 px-2.5 py-1.5 shadow-lg md:px-4">
        <div className="flex items-center gap-1.5 md:gap-2.5">
          <Chip icon="💰" value={formatNum(hud.gold)} color="text-amber-300" title="Gold" />
          <Chip icon="❤️" value={hud.lives} color={hud.lives <= 5 ? 'text-rose-400' : 'text-rose-300'} title="Lives" />
          <Chip icon="🌊" color="text-sky-300" title="Wave"
            value={<>{hud.wave}{!hud.endless && <span className="text-slate-500">/{FINAL_WAVE}</span>}
              {hud.endless && <span className="ml-1 rounded bg-fuchsia-500/30 px-1 text-[9px] font-bold text-fuchsia-300">∞</span>}</>} />
          <span className="hidden sm:block"><Chip icon="👾" value={hud.enemiesAlive} color="text-violet-300" title="Enemies alive" /></span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400 md:gap-3">
          <span className="hidden sm:inline tabular-nums">⏱ {formatTime(hud.time)}</span>
          {settings.showFps && <span className={`tabular-nums ${hud.fps < 50 ? 'text-rose-400' : ''}`}>{hud.fps} FPS</span>}
          <button onClick={() => { audio.play('click'); eng?.setPaused(true) }}
            className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 font-semibold text-slate-200 shadow transition hover:bg-slate-700 hover:brightness-110 active:scale-95">
            ⏸
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* ══ LEFT: TOWER BUILD PANEL ══ */}
        <div className="scroll-thin z-10 flex w-[70px] flex-col gap-1.5 overflow-y-auto border-r border-amber-950/50 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-1.5 md:w-[84px]">
          {TOWER_ORDER.map(tt => {
            const def = TOWERS[tt]
            const rc = RARITY_COLORS[def.rarity]
            const afford = hud.gold >= def.cost
            const active = buildType === tt
            return (
              <button key={tt}
                onClick={() => {
                  audio.play('click')
                  useStore.getState().setBuildType(active ? null : tt)
                  setSelTowerId(null); setHeroSel(false)
                }}
                onMouseEnter={e => setTowerTip({ type: tt, y: (e.currentTarget as HTMLElement).getBoundingClientRect().top })}
                onMouseLeave={() => setTowerTip(null)}
                className={`relative flex flex-col items-center rounded-xl border-2 p-1 pb-0.5 transition-all duration-150 active:scale-95 ${
                  active ? 'scale-105 bg-slate-700/90'
                    : afford ? 'bg-slate-800/90 hover:scale-105 hover:bg-slate-700/80'
                      : 'bg-slate-900/60 opacity-45 grayscale-[35%]'
                }`}
                style={{
                  borderColor: active ? '#fbbf24' : rc + (afford ? '99' : '44'),
                  boxShadow: active ? '0 0 14px rgba(251,191,36,0.45)' : afford ? `0 2px 8px ${rc}22` : 'none',
                }}>
                <span className="pointer-events-none text-xl drop-shadow md:text-2xl">{def.icon}</span>
                <span className={`flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${afford ? 'text-amber-300' : 'text-rose-400'}`}>
                  <span className="text-[8px]">💰</span>{def.cost}
                </span>
                <span className="h-[3px] w-8 rounded-full" style={{ background: rc }} />
              </button>
            )
          })}
        </div>

        {/* tower tooltip (fixed so the scroll panel can't clip it) */}
        {towerTip && <TowerTooltip type={towerTip.type} y={towerTip.y} />}

        {/* ══ CANVAS ══ */}
        <div className="relative flex min-w-0 flex-1 items-center justify-center bg-[#070b16] p-1">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => { if (engine) engine.hoverTile = null; mouseRef.current.over = false }}
            className={`max-h-full w-full rounded-xl shadow-2xl ring-1 ring-black/60 ${panning ? 'cursor-grabbing' : buildType ? 'cursor-crosshair' : 'cursor-grab'}`}
            style={{ aspectRatio: `${MAP_W}/${MAP_H}`, maxWidth: `calc((100vh - 158px) * ${MAP_W / MAP_H})`, touchAction: 'none' }}
          />
          {/* camera controls */}
          <div className="absolute bottom-3 right-3 flex flex-col gap-1">
            <CamBtn label="+" title="Zoom in" onClick={() => zoomBtn(1.3)} />
            <CamBtn label="⌂" title="Reset camera" onClick={() => { engine?.camera.reset(); audio.play('click') }} />
            <CamBtn label="−" title="Zoom out" onClick={() => zoomBtn(1 / 1.3)} />
          </div>
          <div className="pointer-events-none absolute left-3 top-2 hidden rounded-full bg-black/45 px-3 py-1 text-[10px] text-slate-300/90 backdrop-blur-sm lg:block">
            🖱️ Drag / WASD · pan &nbsp;•&nbsp; Scroll · zoom
          </div>
          {/* hero speech bubble */}
          {eng?.heroSpeech && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-slate-600/80 bg-slate-900/90 px-4 py-1.5 text-xs italic text-slate-200 shadow-lg backdrop-blur">
              {eng.heroSpeech.text}
            </div>
          )}
          {/* build hint */}
          {buildType && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-400/30 bg-slate-900/90 px-4 py-1 text-xs text-amber-200 shadow-lg">
              Tap a highlighted tile to build {TOWERS[buildType].name}
            </div>
          )}
        </div>

        {/* ══ RIGHT: CONTEXTUAL INFO PANEL (collapsible) ══ */}
        {showPanel && (
          <div className={`scroll-thin absolute inset-x-0 bottom-0 z-20 overflow-y-auto rounded-t-2xl border-t border-slate-600/60 bg-slate-900/95 p-3 shadow-2xl backdrop-blur md:static md:max-h-none md:rounded-none md:border-l md:border-t-0 ${
            panelMin ? 'max-h-20 md:w-48' : 'max-h-[45%] md:w-64'
          }`}>
            <button
              onClick={() => { audio.play('click'); setPanelMin(m => !m) }}
              className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800/80 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 transition hover:bg-slate-700 hover:text-slate-200">
              {panelMin ? '▲ Show details' : '▼ Hide — view map'}
            </button>
            {panelMin ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-bold text-slate-200">
                  {heroSel && eng?.hero
                    ? `🦸 ${eng.hero.def.name} — tap map to move`
                    : selTower ? `${selTower.def.icon} ${selTower.def.name} Lv${selTower.level}` : ''}
                </span>
                <button onClick={() => { setHeroSel(false); setSelTowerId(null) }}
                  className="shrink-0 rounded-lg px-2 py-0.5 text-slate-400 hover:bg-slate-800">✕</button>
              </div>
            ) : (
              <>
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
              </>
            )}
          </div>
        )}
      </div>

      {/* ══ BOTTOM ACTION BAR ══ */}
      <div className="flex items-center justify-between gap-2 border-t border-amber-950/60 bg-gradient-to-t from-slate-950/95 to-slate-900/95 px-2 py-1.5 shadow-[0_-4px_16px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-1.5">
          <button
            disabled={!canStart || !!hud.gameOver}
            onClick={() => { audio.unlock(); eng?.startWave() }}
            className={`rounded-xl px-3 py-2 text-sm font-bold shadow-lg transition-all duration-150 active:scale-95 md:px-5 ${
              canStart && !hud.gameOver
                ? isBossNext
                  ? 'bg-gradient-to-b from-rose-400 to-rose-700 text-white shadow-rose-500/40 hover:brightness-110 hover:scale-[1.03]'
                  : 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-900 shadow-emerald-500/30 hover:brightness-110 hover:scale-[1.03]'
                : 'cursor-not-allowed bg-slate-800 text-slate-500'
            }`}>
            {isBossNext ? '👑' : '▶'} Wave {Math.min(nextWave, hud.endless ? nextWave : FINAL_WAVE)}
          </button>
          <button
            onClick={() => {
              audio.play('click')
              useStore.getState().setSettings({ autoStart: !settings.autoStart })
              if (eng) eng.autoStart = !settings.autoStart
            }}
            className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-all duration-150 active:scale-95 ${
              settings.autoStart
                ? 'border-emerald-400 bg-emerald-400/20 text-emerald-300 shadow shadow-emerald-500/20'
                : 'border-slate-600 bg-slate-800 text-slate-400 hover:border-slate-400'
            }`}>
            AUTO
          </button>
          {/* segmented speed control */}
          <div className="flex overflow-hidden rounded-xl border border-slate-600 bg-slate-800">
            {([1, 2, 4, 8, 16] as const).map(s => (
              <button key={s}
                onClick={() => { audio.play('click'); eng?.setSpeed(s) }}
                className={`px-1.5 py-2 text-[11px] font-bold tabular-nums transition-colors md:px-2 ${
                  hud.speed === s ? 'bg-sky-500/40 text-sky-100' : 'text-slate-400 hover:bg-slate-700'
                }`}>
                {s}x
              </button>
            ))}
          </div>
        </div>

        {/* next wave preview */}
        {canStart && !hud.gameOver && (
          <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 lg:flex">
            <span className="uppercase tracking-wide text-slate-500">Next:</span>
            {wavePreview(nextWave).slice(0, 5).map(g => (
              <span key={g.type} className="rounded-md border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 shadow-inner"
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
            className="flex items-center gap-1.5 rounded-xl border bg-slate-800/90 px-1.5 py-1 shadow transition-all duration-150 hover:scale-[1.03] hover:bg-slate-700 active:scale-95"
            style={{ borderColor: hero.color + '77' }}>
            <img src={hero.portrait} alt={hero.name}
              className="h-8 w-8 rounded-full border-2 object-cover object-top shadow"
              style={{ borderColor: hero.color }} />
            <div className="hidden text-left sm:block">
              <div className="text-[11px] font-bold leading-none" style={{ color: hero.color }}>
                {hero.name} <span className="font-semibold text-slate-400">Lv{hud.heroLevel}</span>
              </div>
              <div className="mt-1 h-1 w-16 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${(hud.heroMana / hud.heroMaxMana) * 100}%` }} />
              </div>
              <div className="mt-0.5 h-[3px] w-16 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-fuchsia-400 transition-all" style={{ width: `${(hud.heroXp / hud.heroXpNext) * 100}%` }} />
              </div>
            </div>
            {hud.talentPoints > 0 && (
              <span className="animate-pulse rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-900 shadow">+{hud.talentPoints}</span>
            )}
          </button>
          <button
            disabled={!hud.heroUltReady}
            onClick={() => { audio.unlock(); eng?.castUltimate() }}
            title={`${ultDef.name} — ${ultDef.desc}`}
            className={`relative h-11 w-11 overflow-hidden rounded-full border-2 text-lg shadow-lg transition-all duration-150 active:scale-90 ${
              hud.heroUltReady
                ? 'ult-ready border-amber-300 bg-gradient-to-b from-amber-300 to-amber-500 hover:scale-105'
                : 'border-slate-700 bg-slate-800 text-slate-500'
            }`}>
            <span className="relative z-10">{ultDef.icon}</span>
            {!hud.heroUltReady && ultCdFrac > 0 && (
              <span className="absolute inset-0"
                style={{ background: `conic-gradient(rgba(2,6,23,0.75) ${ultCdFrac * 360}deg, transparent 0deg)` }} />
            )}
            {!hud.heroUltReady && hud.heroUltCd > 0 && (
              <span className="absolute inset-x-0 bottom-0.5 z-10 text-center text-[9px] font-bold text-slate-200">{Math.ceil(hud.heroUltCd)}</span>
            )}
          </button>
        </div>
      </div>

      {/* ══ OVERLAYS ══ */}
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

// ─── HUD atoms ────────────────────────────────────────────────────────────────
function Chip({ icon, value, color, title }: { icon: string; value: ReactNode; color: string; title: string }) {
  return (
    <span title={title}
      className={`flex items-center gap-1.5 rounded-full border border-amber-500/15 bg-black/40 px-2.5 py-1 text-sm font-bold shadow-inner tabular-nums ${color}`}>
      <span className="text-xs">{icon}</span>{value}
    </span>
  )
}

function CamBtn({ label, title, onClick }: { label: string; title: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={title}
      className="h-8 w-8 rounded-lg border border-slate-600/80 bg-slate-900/85 text-sm font-bold text-slate-200 shadow-lg backdrop-blur transition hover:bg-slate-700 hover:scale-105 active:scale-95">
      {label}
    </button>
  )
}

function TowerTooltip({ type, y }: { type: TowerType; y: number }) {
  const def = TOWERS[type]
  const rc = RARITY_COLORS[def.rarity]
  return (
    <div className="pointer-events-none fixed z-40 hidden w-52 rounded-xl border bg-slate-900/97 p-3 shadow-2xl backdrop-blur md:block"
      style={{ left: 92, top: Math.min(y, window.innerHeight - 210), borderColor: rc + '88' }}>
      <div className="flex items-center gap-2">
        <span className="text-2xl">{def.icon}</span>
        <div>
          <div className="text-sm font-bold text-slate-100">{def.name}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: rc }}>
            {RARITY_LABELS[def.rarity]} · {def.cost}💰
          </div>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[10px]">
        <span className="rounded bg-slate-800 px-1 py-0.5 text-slate-300">⚔ {def.damage}{def.beam ? '/s' : ''}</span>
        <span className="rounded bg-slate-800 px-1 py-0.5 text-slate-300">◎ {def.range}</span>
        <span className="rounded bg-slate-800 px-1 py-0.5 text-slate-300">{def.beam ? 'beam' : `${def.fireRate}/s`}</span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-400">{def.desc}</p>
      {!def.targetsAir && <p className="mt-1 text-[10px] text-rose-400/90">Cannot target flying enemies</p>}
    </div>
  )
}

// ─── overlay helpers ──────────────────────────────────────────────────────────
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
      className={`rounded-xl px-4 py-2.5 font-bold transition-all duration-150 active:scale-95 ${
        primary
          ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-900 shadow-lg shadow-amber-500/25 hover:brightness-110 hover:scale-[1.02]'
          : 'border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
      }`}>
      {children}
    </button>
  )
}

function SummaryRow() {
  const hud = useStore(s => s.hud)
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

// ─── tower info panel ─────────────────────────────────────────────────────────
function TowerPanel({ tower, eng, gold, onClose, onSold }: {
  tower: Tower; eng: Engine; gold: number; onClose: () => void; onSold: () => void
}) {
  const def = tower.def
  const rc = RARITY_COLORS[def.rarity]
  const maxed = tower.level >= MAX_LEVEL
  const upCost = maxed ? 0 : upgradeCost(def, tower.level)
  const modes: TargetMode[] = ['first', 'strong', 'close']
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border p-1 text-2xl shadow" style={{ borderColor: rc + '88', background: rc + '14' }}>{def.icon}</span>
          <div>
            <div className="font-bold" style={{ color: def.color }}>{def.name}</div>
            <div className="text-[11px] text-slate-400">
              <span className="font-bold uppercase tracking-wide" style={{ color: rc }}>{RARITY_LABELS[def.rarity]}</span>
              {' · '}Level {tower.level}/{MAX_LEVEL} {maxed && <span className="text-amber-300">★ MAX</span>}
            </div>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 transition hover:bg-slate-800">✕</button>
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

      <div className="flex items-center gap-1 text-[11px]">
        <span className="text-slate-400">Target:</span>
        {modes.map(m => (
          <button key={m}
            onClick={() => { eng.towerMgr.setTargetMode(tower, m); audio.play('click') }}
            className={`rounded px-2 py-0.5 font-semibold capitalize transition ${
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
            className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold transition-all duration-150 active:scale-95 ${
              gold >= upCost
                ? 'bg-gradient-to-b from-sky-400 to-sky-600 text-slate-900 shadow shadow-sky-500/25 hover:brightness-110'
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

// ─── hero panel ───────────────────────────────────────────────────────────────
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
        <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 transition hover:bg-slate-800">✕</button>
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
            className={`flex-1 rounded-lg px-2 py-1 font-bold capitalize transition ${
              tab === t ? 'bg-slate-700 text-slate-100' : 'bg-slate-800/60 text-slate-400 hover:text-slate-200'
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
                className={`rounded-lg px-2.5 py-1 text-sm font-bold transition ${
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
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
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
