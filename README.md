# Crystal Guardians — Tower Defense

A complete indie-style tower defense web game built from the
[project specification](Tower_Defense_Game_Specification.md), starring the six
custom hero defenders from the provided reference portraits:

| Hero | Title | Element | Role |
|------|-------|---------|------|
| **Angge** | Celestial Queen | Light / Holy | Support · Healer · Buffer |
| **JM** | Infernal Lord | Fire / Infernal | DPS · Area Damage |
| **Stef** | Water Guardian | Water | Mage · Crowd Control |
| **Chim** | Earth Guardian | Earth | Tank · Defender |
| **Pau** | Forest Fairy | Nature | Support · Utility |
| **AC** | Storm Knight | Lightning / Ice | Assassin · Burst Damage |

## Tech Stack

- **TypeScript + React + Vite**
- **HTML5 Canvas** renderer (object-pooled particles, cached terrain, delta-time loop)
- **Zustand** for UI state
- **TailwindCSS v4** for the interface
- **WebAudio** procedural sound engine (no audio assets needed)
- LocalStorage save system

## Run It

```bash
npm install
npm run dev      # → http://localhost:5173
npm run build    # production build in dist/
```

> Note: this folder contains a private Node.js runtime in `.tools/node/bin`
> (the machine had no system Node). Either add it to PATH or use your own Node ≥ 18:
> `export PATH="$PWD/.tools/node/bin:$PATH"`

## Features

- **8 towers** (Archer, Cannon, Mage, Ice, Poison, Sniper, Tesla, Laser), each with
  5 upgrade levels and a unique max-level ability, targeting modes, 70% sell refund
- **13 enemy types** — normal, fast, tank, flying, armored, ghost (phases out),
  regenerating, splitter (+spawn), shielded, elite (speed aura), mini-boss, boss
- **50 waves** + procedural endless mode, boss every 10th wave, deterministic
  wave generation, next-wave preview
- **3 maps** with unlock progression (Verdant Vale → Twin Rivers → Crystal Spiral)
- **3 difficulty modes** (Easy / Normal / Hard)
- **Heroes**: deploy one per battle — auto-attacks, 3 auto-cast skills, manual
  cinematic ultimate, XP/levels, talent tree (Might/Haste/Wisdom/Spirit),
  equippable relics, movement orders, death & respawn, voice lines, unique passives
- **Status effects**: slow, freeze, stun, root, burn, poison stacks, armor break
- **Juice**: floating damage numbers, crits, screen shake, chain-lightning bolts,
  explosion rings, gold sparkles, range previews, health/shield bars, hero speech
- **Audio**: fully synthesized SFX + generative ambient music, volume sliders
- **Save system**: settings, best wave per map, statistics, 32 achievements
- Fully responsive (desktop + mobile), 60+ FPS with object pooling

## Architecture

```
src/
  game/
    types.ts            shared type definitions
    config/             towers, enemies, heroes, maps, waves, achievements
    engine/
      Engine.ts         simulation core & game loop orchestration
      EnemyManager.ts   movement, status effects, damage model
      TowerManager.ts   targeting, firing, upgrades
      ProjectileManager.ts  homing/piercing projectiles, on-hit effects
      WaveManager.ts    spawn queues, wave lifecycle
      Hero.ts           hero unit, skills, ultimates, talents, relics
      Particles.ts      pooled particle/FX system
      Renderer.ts       canvas renderer
      Audio.ts          WebAudio synth SFX + music
      Save.ts           localStorage persistence
      utils.ts          math/path helpers
  state/store.ts        Zustand UI store
  ui/                   React screens & HUD
public/heroes/          the six canonical hero portraits
```
