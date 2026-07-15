import type { AchievementDef } from '../types'
import { HEROES } from './heroes'
import { MAPS } from './maps'

// 32 achievements
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_blood', name: 'First Blood', icon: '🩸', desc: 'Destroy your first enemy.', check: s => s.enemiesKilled >= 1 },
  { id: 'slayer_100', name: 'Slayer', icon: '⚔️', desc: 'Destroy 100 enemies.', check: s => s.enemiesKilled >= 100 },
  { id: 'slayer_1k', name: 'Exterminator', icon: '🗡️', desc: 'Destroy 1,000 enemies.', check: s => s.enemiesKilled >= 1000 },
  { id: 'slayer_10k', name: 'Legion’s Bane', icon: '💀', desc: 'Destroy 10,000 enemies.', check: s => s.enemiesKilled >= 10000 },
  { id: 'wave_10', name: 'Holding the Line', icon: '🛡️', desc: 'Reach wave 10.', check: s => s.highestWave >= 10 },
  { id: 'wave_25', name: 'Battle-Hardened', icon: '🏹', desc: 'Reach wave 25.', check: s => s.highestWave >= 25 },
  { id: 'wave_50', name: 'Realm Defender', icon: '🏰', desc: 'Reach wave 50.', check: s => s.highestWave >= 50 },
  { id: 'wave_60', name: 'Beyond the Veil', icon: '🌌', desc: 'Reach wave 60 in Endless mode.', check: s => s.highestWave >= 60 },
  { id: 'wave_75', name: 'Eternal Vigil', icon: '♾️', desc: 'Reach wave 75 in Endless mode.', check: s => s.highestWave >= 75 },
  { id: 'gold_10k', name: 'Treasurer', icon: '💰', desc: 'Earn 10,000 total gold.', check: s => s.goldEarned >= 10000 },
  { id: 'gold_100k', name: 'Dragon’s Hoard', icon: '🐲', desc: 'Earn 100,000 total gold.', check: s => s.goldEarned >= 100000 },
  { id: 'dmg_100k', name: 'Heavy Hitter', icon: '💥', desc: 'Deal 100,000 total damage.', check: s => s.damageDealt >= 100000 },
  { id: 'dmg_1m', name: 'Cataclysm', icon: '☄️', desc: 'Deal 1,000,000 total damage.', check: s => s.damageDealt >= 1000000 },
  { id: 'builder_10', name: 'Architect', icon: '🔨', desc: 'Build 10 towers.', check: s => s.towersBuilt >= 10 },
  { id: 'builder_100', name: 'Master Builder', icon: '🏗️', desc: 'Build 100 towers.', check: s => s.towersBuilt >= 100 },
  { id: 'upgrade_25', name: 'Improver', icon: '⬆️', desc: 'Buy 25 tower upgrades.', check: s => s.upgradesBought >= 25 },
  { id: 'upgrade_150', name: 'Perfectionist', icon: '🌟', desc: 'Buy 150 tower upgrades.', check: s => s.upgradesBought >= 150 },
  { id: 'seller', name: 'Tactical Retreat', icon: '🪙', desc: 'Sell a tower.', check: s => s.towersSold >= 1 },
  { id: 'ult_1', name: 'Unleashed', icon: '⚡', desc: 'Cast your first ultimate.', check: s => s.ultimatesCast >= 1 },
  { id: 'ult_25', name: 'Cataclysm Caller', icon: '🌩️', desc: 'Cast 25 ultimates.', check: s => s.ultimatesCast >= 25 },
  { id: 'boss_1', name: 'Tyrant Slayer', icon: '👑', desc: 'Defeat a boss.', check: s => s.bossesKilled >= 1 },
  { id: 'boss_10', name: 'Crownbreaker', icon: '🔱', desc: 'Defeat 10 bosses.', check: s => s.bossesKilled >= 10 },
  { id: 'freeze_100', name: 'Cold Snap', icon: '❄️', desc: 'Freeze 100 enemies.', check: s => s.enemiesFrozen >= 100 },
  { id: 'win_first', name: 'Victory!', icon: '🏆', desc: 'Win a full 50-wave defense.', check: s => s.gamesWon >= 1 },
  { id: 'win_easy', name: 'Gentle Guardian', icon: '🌿', desc: 'Win on Easy difficulty.', check: s => (s.diffWins['easy'] ?? 0) >= 1 },
  { id: 'win_normal', name: 'True Guardian', icon: '⚔️', desc: 'Win on Normal difficulty.', check: s => (s.diffWins['normal'] ?? 0) >= 1 },
  { id: 'win_hard', name: 'Legendary Guardian', icon: '💀', desc: 'Win on Hard difficulty.', check: s => (s.diffWins['hard'] ?? 0) >= 1 },
  { id: 'all_maps', name: 'World Traveler', icon: '🗺️', desc: 'Win on every map.', check: s => MAPS.every(m => (s.mapWins[m.id] ?? 0) >= 1) },
  { id: 'all_heroes', name: 'Council of Six', icon: '👥', desc: 'Win with every hero.', check: s => Object.keys(HEROES).every(h => (s.heroWins[h] ?? 0) >= 1) },
  { id: 'time_1h', name: 'Dedicated', icon: '⏰', desc: 'Play for 1 hour total.', check: s => s.playTime >= 3600 },
  { id: 'time_5h', name: 'Obsessed', icon: '🕰️', desc: 'Play for 5 hours total.', check: s => s.playTime >= 18000 },
  { id: 'waves_200', name: 'Wave Rider', icon: '🌊', desc: 'Clear 200 waves in total.', check: s => s.wavesCleared >= 200 },
]
