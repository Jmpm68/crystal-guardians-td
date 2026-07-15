// Procedural WebAudio sound engine — no external assets required.
// All SFX are synthesized; music is a soft generative pad loop.

type SfxName =
  | 'shoot' | 'cannon' | 'magic' | 'ice' | 'poison' | 'sniper' | 'tesla' | 'laser'
  | 'hit' | 'explosion' | 'death' | 'leak' | 'coin' | 'build' | 'upgrade' | 'sell'
  | 'wave' | 'victory' | 'defeat' | 'ult' | 'heal' | 'freeze' | 'levelup' | 'click'
  | 'achievement' | 'herohit'

class AudioManager {
  private ctx: AudioContext | null = null
  private sfxGain!: GainNode
  private musicGain!: GainNode
  musicVol = 0.4
  sfxVol = 0.7
  private musicTimer: number | null = null
  private lastPlay: Record<string, number> = {}

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
        this.sfxGain = this.ctx.createGain()
        this.sfxGain.gain.value = this.sfxVol
        this.sfxGain.connect(this.ctx.destination)
        this.musicGain = this.ctx.createGain()
        this.musicGain.gain.value = this.musicVol
        this.musicGain.connect(this.ctx.destination)
      } catch { return null }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    return this.ctx
  }

  unlock() { this.ensure() }

  setVolumes(music: number, sfx: number) {
    this.musicVol = music; this.sfxVol = sfx
    if (this.ctx) {
      this.musicGain.gain.value = music
      this.sfxGain.gain.value = sfx
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, opts?: {
    slide?: number; delay?: number; noise?: boolean
  }) {
    const ctx = this.ensure(); if (!ctx) return
    const t0 = ctx.currentTime + (opts?.delay ?? 0)
    if (opts?.noise) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
      const src = ctx.createBufferSource()
      src.buffer = buf
      const flt = ctx.createBiquadFilter()
      flt.type = 'lowpass'; flt.frequency.value = freq
      const g = ctx.createGain()
      g.gain.setValueAtTime(vol, t0)
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur)
      src.connect(flt).connect(g).connect(this.sfxGain)
      src.start(t0); src.stop(t0 + dur)
      return
    }
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (opts?.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t0 + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol, t0)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur)
    osc.connect(g).connect(this.sfxGain)
    osc.start(t0); osc.stop(t0 + dur)
  }

  play(name: SfxName) {
    const now = performance.now()
    // rate-limit identical sfx to avoid clipping storms at 4x speed
    if (now - (this.lastPlay[name] ?? 0) < 45) return
    this.lastPlay[name] = now
    switch (name) {
      case 'shoot': this.tone(880, 0.07, 'square', 0.05, { slide: 440 }); break
      case 'cannon': this.tone(400, 0.25, 'sine', 0.2, { noise: true }); this.tone(120, 0.2, 'sine', 0.15, { slide: 40 }); break
      case 'magic': this.tone(620, 0.15, 'triangle', 0.09, { slide: 1240 }); break
      case 'ice': this.tone(1400, 0.12, 'sine', 0.07, { slide: 2100 }); break
      case 'poison': this.tone(300, 0.14, 'sawtooth', 0.05, { slide: 150 }); break
      case 'sniper': this.tone(2000, 0.18, 'sine', 0.14, { noise: true }); this.tone(200, 0.12, 'square', 0.06, { slide: 60 }); break
      case 'tesla': this.tone(1800, 0.1, 'sawtooth', 0.06, { slide: 300 }); break
      case 'laser': this.tone(220, 0.08, 'sawtooth', 0.03, { slide: 260 }); break
      case 'hit': this.tone(500, 0.05, 'square', 0.04, { slide: 200 }); break
      case 'explosion': this.tone(700, 0.35, 'sine', 0.22, { noise: true }); this.tone(90, 0.3, 'sine', 0.18, { slide: 30 }); break
      case 'death': this.tone(300, 0.18, 'triangle', 0.08, { slide: 80 }); break
      case 'leak': this.tone(180, 0.4, 'sawtooth', 0.16, { slide: 60 }); break
      case 'coin': this.tone(1046, 0.06, 'square', 0.05); this.tone(1568, 0.1, 'square', 0.05, { delay: 0.06 }); break
      case 'build': this.tone(300, 0.1, 'square', 0.08); this.tone(450, 0.12, 'square', 0.08, { delay: 0.08 }); break
      case 'upgrade': this.tone(523, 0.08, 'square', 0.07); this.tone(659, 0.08, 'square', 0.07, { delay: 0.07 }); this.tone(784, 0.14, 'square', 0.08, { delay: 0.14 }); break
      case 'sell': this.tone(600, 0.1, 'square', 0.06, { slide: 300 }); break
      case 'wave': this.tone(392, 0.15, 'triangle', 0.1); this.tone(523, 0.2, 'triangle', 0.1, { delay: 0.12 }); break
      case 'victory': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.12, { delay: i * 0.18 })); break
      case 'defeat': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.12, { delay: i * 0.22 })); break
      case 'ult': this.tone(150, 0.6, 'sawtooth', 0.12, { slide: 600 }); this.tone(900, 0.5, 'sine', 0.1, { delay: 0.15, noise: true }); break
      case 'heal': this.tone(700, 0.2, 'sine', 0.08, { slide: 1400 }); break
      case 'freeze': this.tone(2200, 0.2, 'sine', 0.07, { slide: 700 }); break
      case 'levelup': [659, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.1, { delay: i * 0.09 })); break
      case 'click': this.tone(700, 0.04, 'square', 0.04); break
      case 'achievement': [784, 988, 1175].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.09, { delay: i * 0.12 })); break
      case 'herohit': this.tone(350, 0.08, 'square', 0.05, { slide: 500 }); break
    }
  }

  startMusic() {
    const ctx = this.ensure(); if (!ctx || this.musicTimer !== null) return
    // Gentle generative pad: cycles through a fantasy chord progression.
    const chords = [
      [220, 277.2, 329.6],   // A minor-ish
      [174.6, 220, 261.6],   // F
      [196, 246.9, 293.7],   // G
      [164.8, 207.7, 246.9], // E minor
    ]
    let idx = 0
    const playChord = () => {
      if (!this.ctx) return
      const t0 = this.ctx.currentTime
      for (const f of chords[idx % chords.length]) {
        const osc = this.ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.value = f
        const osc2 = this.ctx.createOscillator()
        osc2.type = 'triangle'
        osc2.frequency.value = f * 2.003
        const g = this.ctx.createGain()
        g.gain.setValueAtTime(0.0001, t0)
        g.gain.linearRampToValueAtTime(0.045, t0 + 1.2)
        g.gain.linearRampToValueAtTime(0.0001, t0 + 4.4)
        osc.connect(g); osc2.connect(g)
        g.connect(this.musicGain)
        osc.start(t0); osc.stop(t0 + 4.5)
        osc2.start(t0); osc2.stop(t0 + 4.5)
      }
      idx++
    }
    playChord()
    this.musicTimer = window.setInterval(playChord, 4200)
  }

  stopMusic() {
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null }
  }
}

export const audio = new AudioManager()
