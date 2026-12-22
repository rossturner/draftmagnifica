import { Box } from '@mui/material'
import { copy } from '../copy.ts'
import { edictName, lawName, sourceName } from '../play/historyText.ts'
import { cinzel, navy } from '../theme.ts'
import { hasEdicts } from '../game/model.ts'
import { Header, Icon, None, Objectives, Panel, PhasePanel, Track } from './parts.tsx'
import { grey, phaseTitle, playerOf, type Screen } from './screen.ts'

const s = copy.screen
const WIDTH = 1600
const HEIGHT = 900
const shown = new Set(['custodians', 'imperial', 'support', 'law'])
const inline = { display: 'inline-flex', alignItems: 'center' }

function Counts({ screen, counts }: { screen: Screen; counts: Record<string, number> }) {
  const players = screen.players.filter((p) => (counts[p.id] ?? 0) > 0)
  if (players.length === 0) return <None />
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px 10px' }}>
      {players.map((p) => (
        <Box component="span" key={p.id} sx={{ ...inline, gap: '3px' }}>
          <Icon player={p} size={26} />
          {counts[p.id]! > 1 && <Box component="b" sx={{ fontFamily: cinzel, fontWeight: 700 }}>{copy.symbols.times}{counts[p.id]}</Box>}
        </Box>
      ))}
    </Box>
  )
}

function Footer({ screen }: { screen: Screen }) {
  const { points, secrets } = screen.play
  const imperial: Record<string, number> = {}
  for (const point of points.filter((p) => p.source === 'imperial')) imperial[point.playerId] = (imperial[point.playerId] ?? 0) + point.points
  const custodians = playerOf(screen, points.find((p) => p.source === 'custodians')?.playerId ?? null)
  const support = points.filter((p) => p.source === 'support')
  const twilight = hasEdicts(screen)
  const other = points.filter((p) => !shown.has(p.source))
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: twilight ? '1.3fr .85fr 3fr' : '1.3fr .85fr 1fr 2fr 1.25fr', gap: '10px', flex: 'none' }}>
      <Panel title={s.secret} wide><Counts screen={screen} counts={secrets} /></Panel>
      <Panel title={s.custodians} wide>{custodians ? <Box><Icon player={custodians} size={26} /></Box> : <None />}</Panel>
      {!twilight && <Panel title={s.imperial} wide><Counts screen={screen} counts={imperial} /></Panel>}
      {!twilight && <Panel title={s.support} wide>
        {support.length === 0 ? <None /> : (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
            {support.map((point) => {
              const from = playerOf(screen, point.from)
              const holder = playerOf(screen, point.playerId)
              return (
                <Box component="span" key={`${point.position}-${point.playerId}`} sx={{ ...inline, gap: '4px' }}>
                  {from && <Icon player={from} size={18} />}
                  <Box component="span" sx={{ color: grey }}>{copy.symbols.to}</Box>
                  {holder && <Icon player={holder} size={26} />}
                </Box>
              )
            })}
          </Box>
        )}
      </Panel>}
      <Panel title={s.other} wide>
        {other.length === 0 ? <None /> : (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
            {other.map((point) => {
              const player = playerOf(screen, point.playerId)
              const name = point.description ? copy.play.points.described(sourceName(point.source), point.description) : sourceName(point.source)
              return (
                <Box component="span" key={`${point.position}-${point.playerId}`} sx={{ ...inline, gap: '8px', fontWeight: 600 }}>
                  {player && <Icon player={player} size={26} />}
                  {copy.play.points.worth(name, point.points)}
                </Box>
              )
            })}
          </Box>
        )}
      </Panel>
    </Box>
  )
}

function Laws({ screen }: { screen: Screen }) {
  const laws = screen.play.laws
  return (
    <Panel title={s.laws} wide grow>
      {laws.length === 0 ? <None /> : laws.map((law) => {
        const holder = playerOf(screen, law.holder)
        return (
          <Box key={law.id} sx={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 18, fontWeight: 600, minHeight: 30 }}>
            {lawName(law.id)}
            {holder && <Box component="span" sx={{ ml: 'auto', display: 'flex' }}><Icon player={holder} size={22} /></Box>}
          </Box>
        )
      })}
    </Panel>
  )
}

function Edicts({ screen }: { screen: Screen }) {
  const edicts = [...screen.play.edicts].reverse()
  return (
    <Panel title={s.edicts} wide grow>
      {edicts.length === 0 ? <None /> : edicts.map((edict) => {
        const censured = edict.active ? playerOf(screen, edict.playerId) : undefined
        return (
          <Box key={edict.position} sx={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 18, fontWeight: 600, minHeight: 30 }}>
            {edictName(edict.id)}
            {censured && <Box component="span" sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: '6px', fontSize: 15, color: grey, fontWeight: 400 }}>{s.censured}<Icon player={censured} size={22} /></Box>}
          </Box>
        )
      })}
    </Panel>
  )
}

export function Wide({ screen, width, height }: { screen: Screen; width: number; height: number }) {
  const scale = Math.min(width / WIDTH, height / HEIGHT)
  return (
    <Box sx={{ position: 'fixed', inset: 0, bgcolor: navy, overflow: 'hidden' }}>
      <Box sx={{ position: 'absolute', left: `${(width - WIDTH * scale) / 2}px`, top: `${(height - HEIGHT * scale) / 2}px`, width: WIDTH, height: HEIGHT, transform: `scale(${scale})`, transformOrigin: '0 0', p: '22px 24px', display: 'flex', flexDirection: 'column', gap: '14px', color: '#f1f1f3', fontSize: 16, lineHeight: 1.45 }}>
        <Header screen={screen} wide />
        <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '370px minmax(0, 1fr)', gap: '14px' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '14px', minHeight: 0 }}>
            <Panel title={phaseTitle(screen)} wide><PhasePanel screen={screen} wide /></Panel>
            {hasEdicts(screen) ? <Edicts screen={screen} /> : <Laws screen={screen} />}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '14px', minHeight: 0 }}>
            <Track screen={screen} wide />
            <Objectives screen={screen} wide />
            <Footer screen={screen} />
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
