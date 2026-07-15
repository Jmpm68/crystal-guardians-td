import { useStore } from './state/store'
import MainMenu from './ui/MainMenu'
import MapSelect from './ui/MapSelect'
import HeroSelect from './ui/HeroSelect'
import GameScreen from './ui/GameScreen'
import AchievementsScreen from './ui/AchievementsScreen'
import StatsScreen from './ui/StatsScreen'
import SettingsScreen from './ui/SettingsScreen'
import HowToScreen from './ui/HowToScreen'
import Toasts from './ui/Toasts'

export default function App() {
  const screen = useStore(s => s.screen)
  return (
    <div className="h-full w-full overflow-hidden">
      {screen === 'menu' && <MainMenu />}
      {screen === 'maps' && <MapSelect />}
      {screen === 'hero' && <HeroSelect />}
      {screen === 'game' && <GameScreen />}
      {screen === 'achievements' && <AchievementsScreen />}
      {screen === 'stats' && <StatsScreen />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'howto' && <HowToScreen />}
      <Toasts />
    </div>
  )
}
