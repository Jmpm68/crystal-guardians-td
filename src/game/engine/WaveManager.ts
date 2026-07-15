import type { WaveDef } from '../types'
import { FINAL_WAVE, generateWave, waveReward } from '../config/waves'
import type { Engine } from './Engine'

interface PendingSpawn { type: WaveDef['groups'][number]['type']; at: number }

export class WaveManager {
  wave = 0
  state: 'idle' | 'spawning' | 'active' | 'done' = 'idle'
  private queue: PendingSpawn[] = []
  private timer = 0
  private currentDef: WaveDef | null = null
  autoStartDelay = 0

  constructor(private engine: Engine) {}

  get currentHpMult(): number {
    return this.currentDef?.hpMult ?? 1
  }

  startNext(): boolean {
    if (this.state === 'spawning' || this.state === 'active') return false
    this.wave++
    const def = generateWave(this.wave)
    this.currentDef = def
    this.queue = []
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) {
        this.queue.push({ type: g.type, at: g.delay + i * g.interval })
      }
    }
    this.queue.sort((a, b) => a.at - b.at)
    this.timer = 0
    this.state = 'spawning'
    this.engine.audio.play('wave')
    this.engine.particles.text(this.engine.width / 2, 60, def.label, def.isBoss ? '#ef4444' : '#e2e8f0', 22)
    return true
  }

  update(dt: number) {
    const eng = this.engine
    if (this.state === 'spawning') {
      this.timer += dt
      while (this.queue.length > 0 && this.queue[0].at <= this.timer) {
        const s = this.queue.shift()!
        eng.enemyMgr.spawn(s.type, this.currentDef!.hpMult)
      }
      if (this.queue.length === 0) this.state = 'active'
    }
    if (this.state === 'active' && eng.enemyMgr.enemies.length === 0) {
      this.state = 'done'
      this.onWaveComplete()
    }
    if (this.state === 'done' && this.autoStartDelay > 0) {
      this.autoStartDelay -= dt
      if (this.autoStartDelay <= 0) this.startNext()
    }
  }

  private onWaveComplete() {
    const eng = this.engine
    const reward = Math.round(waveReward(this.wave) * eng.diffCfg.goldMult)
    eng.addGold(reward, eng.width / 2, 80)
    eng.stats.wavesCleared++
    if (this.wave > (eng.stats.highestWave ?? 0)) eng.stats.highestWave = this.wave
    eng.onWaveCleared(this.wave)

    if (this.wave >= FINAL_WAVE && !eng.endless) {
      eng.victory()
      return
    }
    if (eng.autoStart) this.autoStartDelay = 2.5
  }

  reset() {
    this.wave = 0
    this.state = 'idle'
    this.queue = []
    this.currentDef = null
    this.autoStartDelay = 0
  }
}
