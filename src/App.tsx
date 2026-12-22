import { Route, Routes } from 'react-router'
import { Account } from './pages/Account.tsx'
import { FactionInfo } from './factions/FactionInfo.tsx'
import { KingInfo } from './twilight/KingInfo.tsx'
import { GamePage } from './game/GamePage.tsx'
import { EditGame, NewGame } from './pages/GameForm.tsx'
import { GameMapPage } from './pages/GameMapPage.tsx'
import { Games } from './pages/Games.tsx'
import { Home } from './pages/Home.tsx'
import { ScrollToTop } from './ScrollToTop.tsx'
import { ScreenPage } from './screen/ScreenPage.tsx'
import { BoardPage, Boards } from './pages/Boards.tsx'
import { MapPage } from './pages/MapPage.tsx'
import { Maps } from './pages/Maps.tsx'
import { NotFound, Privacy, Terms } from './pages/Static.tsx'

export default function App() {
  return (
    <FactionInfo>
      <KingInfo>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/games" element={<Games />} />
          <Route path="/account" element={<Account />} />
          <Route path="/games/new" element={<NewGame />} />
          <Route path="/game/:gameId/screen" element={<ScreenPage />} />
          <Route path="/game/:gameId" element={<GamePage />} />
          <Route path="/game/:gameId/edit" element={<EditGame />} />
          <Route path="/game/:gameId/map" element={<GameMapPage />} />
          <Route path="/boards" element={<Boards />} />
          <Route path="/boards/:slug" element={<BoardPage />} />
          <Route path="/maps" element={<Maps />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </KingInfo>
    </FactionInfo>
  )
}
