# Indie Tower Defense Game Specification

This Markdown document contains the complete project prompt below, with
one requested modification:

-   **Target platform:** Web application only (desktop + mobile
    responsive). No native/mobile packaging is required.
-   **Difficulty Modes:** Include selectable difficulty modes **only if
    they are not already implemented**. Otherwise, keep the original
    design unchanged.

------------------------------------------------------------------------

You are an expert senior game developer. Build a complete, polished
Tower Defense game from scratch.

## Tech Stack

-   TypeScript
-   React
-   Vite
-   HTML5 Canvas (preferred) or PixiJS if necessary
-   Zustand for state management
-   TailwindCSS for UI
-   Modular architecture
-   Clean, scalable codebase
-   Mobile and desktop responsive

The game should feel similar to Bloons TD, Kingdom Rush, and Element TD,
but must be completely original with original assets (simple generated
shapes/placeholders are fine).

  ----------
  GAMEPLAY
  ----------

Players defend their base by placing towers along a path.

Enemies follow the path.

If enemies reach the base, player loses health.

Game ends when: - Base HP reaches 0 - Player survives all waves

Include: - Start Wave button - Auto Start option - Pause - Resume - Fast
Forward (2x, 4x) - Restart

  -----
  MAP
  -----

Generate maps procedurally or provide multiple maps.

Each map contains: - Enemy spawn - Goal/Base - Curved path - Grass
terrain - Tower build spots

Future maps should be easy to add.

  ---------
  ECONOMY
  ---------

Player starts with gold.

Gain gold by: - Killing enemies - Wave completion - Bonus objectives

Tower placement costs gold.

Selling returns 70%.

  --------
  TOWERS
  --------

Implement at least 8 unique towers.

Example:

1.  Archer

-   Fast attack
-   Medium damage

2.  Cannon

-   Splash damage

3.  Mage

-   Magic damage
-   Ignores armor

4.  Ice Tower

-   Slows enemies

5.  Poison Tower

-   Damage over time

6.  Sniper

-   Huge range
-   Slow attack

7.  Tesla Tower

-   Chains lightning

8.  Laser Tower

-   Continuous beam

Each tower has:

-   Range
-   Attack Speed
-   Damage
-   Upgrade Tree
-   Attack Animation
-   Different projectile

  ----------
  UPGRADES
  ----------

Each tower has 5 upgrade levels.

Stats improve: - Damage - Range - Fire Rate - Projectile Speed

Max level unlocks unique ability.

  ---------
  ENEMIES
  ---------

Create at least 12 enemy types.

Examples:

Normal Fast Tank Flying Armored Ghost Boss Mini Boss Regenerating
Splitter Shielded Elite

Each enemy has:

-   HP
-   Armor
-   Speed
-   Gold reward
-   Special abilities

  -------
  WAVES
  -------

At least 50 waves.

Difficulty scales naturally.

Boss every 10 waves.

Procedurally generate waves after wave 50.

  -------------
  PROJECTILES
  -------------

Implement:

Arrow

Fireball

Ice

Lightning

Laser

Cannonball

Poison

Each projectile has animations.

  ----------------
  STATUS EFFECTS
  ----------------

Support:

Slow

Burn

Poison

Stun

Chain Lightning

Armor Break

Freeze

DOT

  -----------
  PARTICLES
  -----------

Add satisfying particle effects:

Explosion

Hit

Critical hit

Lightning

Smoke

Fire

Ice shards

Gold collection

  ----
  UI
  ----

Professional game UI.

Top: - Gold - Lives - Wave - FPS - Time

Left: Tower selection

Right: Tower info

Bottom: Action buttons

Include smooth animations.

  -------
  AUDIO
  -------

Support:

Music

Tower sounds

Enemy sounds

Explosion

Victory

Defeat

Volume sliders.

  -------------
  SAVE SYSTEM
  -------------

Automatically save:

Unlocked maps

Settings

Highest wave

Statistics

Achievements

Use localStorage.

  ------------
  STATISTICS
  ------------

Track:

Enemies killed

Damage dealt

Highest wave

Gold earned

Play time

Favorite tower

  --------------
  ACHIEVEMENTS
  --------------

Implement at least 30 achievements.

  ---------
  VISUALS
  ---------

Modern minimalist style.

Soft shadows.

Juicy animations.

Floating damage numbers.

Screen shake.

Glow effects.

Health bars.

Cooldown indicators.

Range preview.

Animated projectiles.

  ---------
  QUALITY
  ---------

Use:

Object pooling

Delta time

Efficient collision detection

Spatial partitioning if needed

Optimized rendering

60+ FPS

  --------------
  ARCHITECTURE
  --------------

Separate modules:

Game Engine

Renderer

Wave Manager

Enemy Manager

Tower Manager

Projectile Manager

Particle System

Audio Manager

Save Manager

UI Manager

Map Loader

Upgrade System

Achievement System

Utilities

  ----------------
  BONUS FEATURES
  ----------------

Implement if possible:

Daily Challenge

Endless Mode

Sandbox Mode

Random Tower Mode

Prestige System

Research Tree

Tower Synergies

Weather Effects

Day/Night Cycle

Difficulty Settings

  --------------
  CODE QUALITY
  --------------

Write production-quality code.

Use SOLID principles.

Strong typing.

Reusable components.

Well-documented.

Avoid duplicated logic.

  ------------------
  FOLDER STRUCTURE
  ------------------

Organize everything professionally.

Example:

src/ engine/ entities/ enemies/ towers/ projectiles/ systems/ ui/
assets/ hooks/ utils/ state/ maps/ audio/

  ------------
  FINAL GOAL
  ------------

The finished project should feel like a complete indie-quality Tower
Defense game that could later be published on Steam, itch.io, or mobile
with minimal changes.

Begin by planning the architecture, then implement the project
incrementally. After each major milestone, verify that the game runs
correctly before moving to the next feature. Keep all systems modular
and extensible so new towers, enemies, maps, and game modes can be added
with minimal code changes.

  -----------------------------------
  CUSTOM HERO DEFENDERS (IMPORTANT)
  -----------------------------------

I have provided reference images for my custom hero defenders.

Names of the defenders are beside their tittle

Use these images as the visual inspiration for every hero's appearance,
armor, color palette, magical element, personality, animations, and
combat style.

Do NOT redesign them into different characters. Preserve their overall
aesthetic while creating original game-ready artwork inspired by them.

Each hero should have: - High-quality Live2D-style or fantasy RPG
portrait - Full-body in-game sprite - Idle animation - Attack
animation - Skill animation - Ultimate animation - Death animation -
Voice placeholder support - Original fantasy name - Original lore -
Personality - Unique passive - Three active skills - Ultimate ability -
Upgrade tree - Talent tree

Assign their attributes based on their visual appearance:

### Hero 1 --- Celestial Queen (Angge)

Reference: - White and gold royal attire - Crown - Divine heavenly
kingdom - Elegant and graceful

Element: Light / Holy

Role: Support • Healer • Buffer

Suggested abilities: - Heal allies - Bless towers - Increase attack
speed - Shield nearby defenders - Ultimate summons heavenly light that
damages enemies while healing allies

------------------------------------------------------------------------

### Hero 2 --- Infernal Lord (JM)

Reference: - Black and crimson armor - Lava environment - Holds fiery
crystal - Dark warrior

Element: Fire / Infernal

Role: DPS • Area Damage

Suggested abilities: - Fireball - Meteor Shower - Lava Explosion - Burn
Damage Over Time - Ultimate summons an infernal dragon or volcanic
eruption

------------------------------------------------------------------------

### Hero 3 --- Water Guardian (Stef)

Reference: - Emerald armor - Blue crystals - Waterfalls - Holds water
sphere

Element: Water

Role: Mage • Crowd Control

Suggested abilities: - Water Blast - Tsunami - Freeze enemies - Slow
enemies - Ultimate creates a giant whirlpool

------------------------------------------------------------------------

### Hero 4 --- Earth Guardian (Chim)

Reference: - Brown armor - Green crystals - Nature environment - Crystal
magic

Element: Earth

Role: Tank • Defender

Suggested abilities: - Stone Wall - Earthquake - Crystal Spike - Taunt
nearby enemies - Ultimate raises massive crystal pillars

------------------------------------------------------------------------

### Hero 5 --- Forest Fairy (Pau)

Reference: - Fairy wings - Forest village - Nature magic - Warm and
cheerful

Element: Nature

Role: Support • Utility

Suggested abilities: - Summon forest spirits - Heal nearby towers - Root
enemies - Increase gold generation - Ultimate transforms part of the
battlefield into an enchanted forest that weakens enemies and empowers
allies

------------------------------------------------------------------------

### Hero 6 --- Storm Knight (AC)

Reference: - White and silver armor - Blue crystals - Storm kingdom -
Noble knight

Element: Lightning / Ice

Role: Assassin • Burst Damage

Suggested abilities: - Lightning Dash - Thunder Strike - Ice Lance -
Chain Lightning - Ultimate summons a devastating storm across the
battlefield

------------------------------------------------------------------------

GAMEPLAY INTEGRATION

Heroes are separate from normal towers.

Players can deploy one hero at the start of the game.

Heroes gain experience from defeating enemies.

Heroes level up during battle.

Each level unlocks stronger stats and abilities.

Heroes have: - HP - Mana - Attack Damage - Armor - Magic Resistance -
Attack Speed - Critical Chance - Movement Speed

Heroes can equip: - Weapons - Armor - Accessories - Artifacts - Relics

Each hero should have: - Distinct visual effects matching their
element - Original sound effects - Unique voice lines (placeholder
support) - Cinematic ultimate animations - Individual lore connected to
the game's world

IMPORTANT: Treat these reference images as the canonical heroes of the
game. Their appearance, color themes, and elemental identities should
remain consistent throughout the project. Build the game's art
direction, UI, icons, loading screens, story, and promotional artwork
around these six heroes, making them the primary defenders and central
protagonists of the game.

I want it to have a game mode Difficulty i dont know if it it included
if it is dont add it

possible changes is that i want this to become a web app only

Generate a .md file for this
