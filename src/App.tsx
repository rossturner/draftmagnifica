import { Route, Routes } from 'react-router'
import { Account } from './pages/Account.tsx'
import { FactionInfo } from './factions/FactionInfo.tsx'
import { GamePage } from './game/GamePage.tsx'
import { EditGame, NewGame } from './pages/GameForm.tsx'
import { Games } from './pages/Games.tsx'
import { Home } from './pages/Home.tsx'
import { NotFound, Privacy, Terms } from './pages/Static.tsx'

export default function App() {
  return (
    <FactionInfo>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<Games />} />
        <Route path="/account" element={<Account />} />
        <Route path="/games/new" element={<NewGame />} />
        <Route path="/game/:gameId" element={<GamePage />} />
        <Route path="/game/:gameId/edit" element={<EditGame />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </FactionInfo>
  )
}
