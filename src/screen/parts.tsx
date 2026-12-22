import { Box } from '@mui/material'
import type { ReactNode } from 'react'
import { objectiveById, phasesFor, secretById, strategyCardName } from '../../worker/play/cards.ts'
import type { RevealedObjective } from '../../worker/play/view.ts'
import { copy } from '../copy.ts'
import { emblemFor, hasEdicts, tokensOf } from '../game/model.ts'
import { edictName } from '../play/historyText.ts'
import { cinzel, gold, navy, outline, paper, ringed } from '../theme.ts'
import { grey, line, playerOf, type Screen, type ScreenPlayer, shownName, totalOf } from './screen.ts'

const s = copy.screen

export function Icon({ player, size, ring = 3 }: { player: ScreenPlayer; size: number; ring?: number }) {
  const src = emblemFor(player)
  return (
    <Box component="span" sx={{ ...ringed(player.colourId, ring), flex: 'none', p: ring > 2 ? '2px' : '1px' }}>
      {src ? <Box component="img" src={src} alt={player.name} sx={{ width: size, height: size, display: 'block', objectFit: 'contain' }} /> : <Box sx={{ width: size, height: size }} />}
    </Box>
  )
}

export function Panel({ title, wide, grow, children }: { title?: string; wide: boolean; grow?: boolean; children: ReactNode }) {
  return (
    <Box sx={{ bgcolor: paper, border: `1px solid ${outline}`, borderRadius: '8px', p: wide ? '12px 14px' : '4px 6px', minWidth: 0, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: grow ? 1 : 'none' }}>
      {title && <Box component="h3" sx={{ font: `600 17px/1.2 ${cinzel}`, color: gold, letterSpacing: '.05em', m: '0 0 8px' }}>{title}</Box>}
      {children}
    </Box>
  )
}

export const None = () => <Box component="span" sx={{ color: grey }}>{s.none}</Box>

export function Header({ screen, wide }: { screen: Screen; wide: boolean }) {
  const play = screen.play
  const tyrant = play.phase === 'strategy' && !play.winner ? playerOf(screen, play.tyrant) : undefined
  return (
    <Box sx={{ display: 'flex', flexWrap: wide ? 'nowrap' : 'wrap', alignItems: 'center', gap: wide ? '12px' : '6px 10px', flex: 'none' }}>
      <Box sx={{ fontFamily: cinzel, fontWeight: 600, letterSpacing: '.03em', fontSize: wide ? 34 : 19, color: gold, mr: wide ? '16px' : 0, whiteSpace: 'nowrap' }}>{copy.play.round(play.round)}</Box>
      <Box sx={{ display: 'flex', gap: wide ? '10px' : '5px' }}>
        {phasesFor(screen.mode).map((phase) => {
          const on = !play.winner && play.phase === phase
          return (
            <Box key={phase} aria-current={on ? 'step' : undefined} sx={{ px: wide ? '20px' : '11px', py: wide ? '6px' : '2px', borderRadius: '99px', fontSize: wide ? 20 : 13, fontWeight: 600, border: `1px solid ${on ? gold : 'rgba(255,255,255,.25)'}`, bgcolor: on ? gold : 'transparent', color: on ? navy : grey, whiteSpace: 'nowrap' }}>
              {copy.play.phases[phase]}
            </Box>
          )
        })}
      </Box>
      <Box sx={{ ml: 'auto', fontSize: wide ? 24 : 14, fontWeight: 600, textAlign: 'right', minWidth: 0 }}>
        {line(screen)}
        {tyrant && <Box sx={{ fontSize: wide ? 17 : 12.5, color: grey, fontWeight: 500 }}>{copy.play.tyrantIs(shownName(screen, tyrant, wide))}</Box>}
      </Box>
    </Box>
  )
}

function Row({ number, now, off, wide, tight, roomy, right, children }: { number?: number; now?: boolean; off?: boolean; wide: boolean; tight?: boolean; roomy?: boolean; right?: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: wide ? '10px' : '6px', fontSize: wide ? 20 : 15, px: wide ? '8px' : '5px', py: wide ? (tight ? '3px' : '7px') : roomy ? '5px' : 0, minHeight: wide ? (tight ? 44 : 52) : roomy ? 38 : 0, flex: wide ? 'none' : 1, borderRadius: wide ? '7px' : '5px', whiteSpace: 'nowrap', outline: now ? `2px solid ${gold}` : 'none', outlineOffset: '-2px', bgcolor: now ? 'rgba(226,180,90,.12)' : 'transparent', opacity: off ? 0.45 : 1, minWidth: 0 }}>
      {number !== undefined && <Box component="span" sx={{ fontFamily: cinzel, fontWeight: 700, fontSize: wide ? 21 : 15, color: gold, width: wide ? 22 : 14, textAlign: 'center', flex: 'none' }}>{number}</Box>}
      {children}
      {right !== undefined && <Box component="span" sx={{ ml: 'auto', pl: '6px', fontSize: wide ? 17 : 12.5, color: grey, display: 'flex', alignItems: 'center', gap: '6px', flex: '0 3 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{typeof right === 'string' ? <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{right}</Box> : right}</Box>}
    </Box>
  )
}

function Name({ screen, player, wide, plain = false }: { screen: Screen; player: ScreenPlayer; wide: boolean; plain?: boolean }) {
  const token = plain ? '' : tokensOf(screen.play, player.id)
  return (
    <Box component="span" sx={{ lineHeight: token ? 1.1 : 'inherit', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', ...(wide ? {} : { flex: 'none', maxWidth: '75%' }) }}>
      {shownName(screen, player, wide)}
      {token && <Box component="span" sx={{ display: 'block', fontSize: wide ? 14 : 11, color: gold, fontWeight: 600 }}>{token}</Box>}
    </Box>
  )
}

export function LatestEdict({ screen }: { screen: Screen }) {
  const latest = screen.play.edicts.at(-1)
  const censured = screen.players.filter((p) => screen.play.edicts.some((e) => e.active && e.playerId === p.id))
  if (!hasEdicts(screen) || !latest) return null
  return (
    <Box sx={{ fontSize: 13, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 10px', px: '5px', minWidth: 0 }}>
      <Box component="span" sx={{ color: grey }}>{s.edict}<Box component="b" sx={{ color: '#f1f1f3', ml: '5px' }}>{edictName(latest.id)}</Box></Box>
      {censured.length > 0 && <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: grey }}>{s.censured}{censured.map((p) => <Icon key={p.id} player={p} size={14} ring={2} />)}</Box>}
    </Box>
  )
}

export function PhasePanel({ screen, wide }: { screen: Screen; wide: boolean }) {
  const play = screen.play
  const icon = wide ? 28 : 18
  const ring = wide ? 3 : 2
  const tight = screen.players.length > 8
  const winner = playerOf(screen, play.winner)
  if (winner) {
    return (
      <Box sx={{ textAlign: 'center', py: wide ? '34px' : '14px' }}>
        <Icon player={winner} size={wide ? 140 : 90} ring={wide ? 4 : 3} />
        <Box sx={{ fontFamily: cinzel, fontWeight: 600, letterSpacing: '.03em', fontSize: wide ? 38 : 22 }}>{winner.name}</Box>
        <Box sx={{ color: gold }}>{s.winnerPoints(totalOf(screen, winner.id))}</Box>
      </Box>
    )
  }
  if (play.phase === 'strategy') {
    const chooser = playerOf(screen, play.chooser)
    return (
      <>
        {wide && chooser && (
          <Box sx={{ mb: '6px' }}>
            <Row now wide tight={tight} right={s.choosingRow}><Icon player={chooser} size={icon} ring={ring} /><Name screen={screen} player={chooser} wide plain /></Row>
          </Box>
        )}
        {play.cards.map((card) => {
          const holder = playerOf(screen, card.holder)
          const right = holder ? <><Box component="span" sx={{ color: '#f1f1f3', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', flex: wide ? '0 1 auto' : 'none' }}>{shownName(screen, holder, wide)}</Box><Icon player={holder} size={icon - 4} ring={ring} /></> : card.goods > 0 ? <Box component="span" sx={{ color: '#6CC7E6', fontWeight: 600 }}>{copy.play.strategy.goods(card.goods)}</Box> : null
          return <Row key={card.id} number={card.number} wide={wide} tight={tight} right={right}><Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', flex: wide ? 'none' : '0 100 auto' }}>{strategyCardName[card.id]}</Box></Row>
        })}
      </>
    )
  }
  if (play.phase === 'benediction') {
    const tyrant = playerOf(screen, play.tyrant)
    return tyrant ? (
      <Box>
        <Row now wide={wide} tight={tight} roomy><Icon player={tyrant} size={icon} ring={ring} /><Name screen={screen} player={tyrant} wide={wide} /></Row>
        {!wide && <Box sx={{ mt: '8px' }}><LatestEdict screen={screen} /></Box>}
      </Box>
    ) : <None />
  }
  if (play.phase === 'agenda') {
    return play.votingOrder.map((id, i) => {
      const player = playerOf(screen, id)
      if (!player) return null
      return <Row key={id} number={i + 1} wide={wide} tight={tight}><Icon player={player} size={icon} ring={ring} /><Name screen={screen} player={player} wide={wide} /></Row>
    })
  }
  return play.turnOrder.map((turn) => {
    const player = playerOf(screen, turn.playerId)
    if (!player) return null
    const passed = play.phase === 'action' && play.passed.includes(turn.playerId)
    return (
      <Row key={turn.playerId} number={turn.number} wide={wide} tight={tight} off={passed} now={play.phase === 'action' && play.acting === turn.playerId} right={passed ? s.passed : turn.cards.map((c) => strategyCardName[c]).join(copy.symbols.separator)}>
        <Icon player={player} size={icon} ring={ring} />
        <Name screen={screen} player={player} wide={wide} />
      </Row>
    )
  })
}

function Overlapping({ players, size, ring, rows, centred = false }: { players: ScreenPlayer[]; size: number; ring: number; rows: number; centred?: boolean }) {
  const each = Math.ceil(players.length / Math.max(1, rows))
  const lines = Array.from({ length: Math.ceil(players.length / Math.max(1, each)) }, (_, i) => players.slice(i * each, (i + 1) * each))
  const width = size + 2 * (ring + (ring > 2 ? 2 : 1))
  return lines.map((line, i) => (
    <Box key={i} sx={{ display: 'flex', justifyContent: centred ? 'center' : 'flex-start', mt: i > 0 ? '2px' : 0 }}>
      {line.map((p) => (
        <Box key={p.id} sx={{ flex: `0 1 ${width + (centred ? 0 : 2)}px`, minWidth: 0, '&:last-of-type': { flexShrink: 0 } }}>
          <Icon player={p} size={size} ring={ring} />
        </Box>
      ))}
    </Box>
  ))
}

export function Track({ screen, wide }: { screen: Screen; wide: boolean }) {
  const target = screen.play.victoryPoints
  const ring = wide ? 3 : 2
  const at = (v: number) => screen.players.filter((p) => Math.min(target, Math.max(0, totalOf(screen, p.id))) === v)
  return (
    <Box role="group" aria-label={s.points} sx={{ display: 'grid', gridTemplateColumns: `repeat(${target + 1}, minmax(0, 1fr))`, gap: wide ? '6px' : '3px', flex: 'none' }}>
      {Array.from({ length: target + 1 }, (_, v) => {
        const here = at(v)
        const rows = here.length > 3 ? 2 : 1
        const [one, two] = wide ? (target > 10 ? [24, 20] : [30, 24]) : [16, 13]
        const size = rows > 1 ? two : one
        return (
          <Box key={v} sx={{ bgcolor: paper, border: `1px solid ${v === target ? gold : 'rgba(255,255,255,.18)'}`, borderRadius: wide ? '7px' : '5px', height: wide ? 102 : 69, textAlign: 'center', pt: wide ? '4px' : '1px', px: '2px', minWidth: 0 }}>
            <Box sx={{ fontFamily: cinzel, fontWeight: 700, fontSize: wide ? 21 : 14, lineHeight: 1.2, color: v === target ? gold : grey, mb: wide ? '3px' : '1px' }}>{v}</Box>
            <Overlapping players={here} size={size} ring={ring} rows={rows} centred />
          </Box>
        )
      })}
    </Box>
  )
}

const stageColour = { 1: { line: 'rgba(226,160,60,.75)', fill: 'rgba(226,160,60,.1)', worth: '#E2A03C' }, 2: { line: 'rgba(90,150,230,.85)', fill: 'rgba(90,150,230,.12)', worth: '#5A96E6' } } as const

function Objective({ screen, objective, stage, wide, crowded }: { screen: Screen; objective: RevealedObjective; stage: 1 | 2; wide: boolean; crowded: boolean }) {
  const card = objective.secret ? secretById.get(objective.id) : objectiveById.get(objective.id)
  const colour = stageColour[stage]
  const scorers = screen.players.filter((p) => objective.scoredBy.includes(p.id))
  const worth = <Box component="span" sx={{ float: wide ? 'right' : 'none', ml: wide ? '8px' : '4px', fontFamily: cinzel, fontWeight: 700, fontSize: wide ? 23 : 14, lineHeight: 1, color: colour.worth }}>{objective.worth}</Box>
  return (
    <Box sx={{ border: `${wide ? 2 : 1.5}px solid ${colour.line}`, bgcolor: colour.fill, borderRadius: wide ? '9px' : '6px', p: wide ? '11px 12px' : '5px 7px', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      <Box sx={{ fontSize: wide ? 20 : 'clamp(10.5px, 1.8vw, 13px)', fontWeight: 700, lineHeight: 1.15, overflowWrap: 'break-word', hyphens: 'auto', flex: 'none' }}>
        {wide && worth}
        {card?.name ?? objective.id}
        {!wide && worth}
      </Box>
      {wide && (
        <Box sx={{ fontSize: 16.5, lineHeight: 1.3, color: '#c2c7d4', mt: '4px', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {card?.condition}
          {objective.secret && <Box sx={{ fontSize: 14, color: grey, mt: '4px' }}>{copy.play.objectives.leaked}</Box>}
        </Box>
      )}
      {wide ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '5px', mt: '4px' }}>
          {scorers.map((p) => <Icon key={p.id} player={p} size={crowded ? 22 : 28} />)}
        </Box>
      ) : (
        <Box sx={{ mt: 'auto', pt: '2px' }}><Overlapping players={scorers} size={17} ring={2} rows={scorers.length > 6 ? 2 : Math.ceil(scorers.length / 3)} /></Box>
      )}
    </Box>
  )
}

function Unrevealed({ stage, wide }: { stage: 1 | 2; wide: boolean }) {
  return (
    <Box sx={{ border: `${wide ? 2 : 1.5}px dashed ${stageColour[stage].line}`, borderRadius: wide ? '9px' : '6px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: grey, opacity: 0.7, fontSize: wide ? 17 : 13, minWidth: 0, textAlign: 'center' }}>
      <Box component="span" sx={{ fontFamily: cinzel, fontWeight: 600, letterSpacing: '.03em' }}>{copy.play.objectives.stage(stage)}</Box>
      {s.notRevealed}
    </Box>
  )
}

export function Objectives({ screen, wide, upright = false }: { screen: Screen; wide: boolean; upright?: boolean }) {
  const shown = screen.play.objectives
  const inStage = (n: 1 | 2) => shown.filter((o) => !o.secret && (objectiveById.get(o.id)?.stage ?? 1) === n)
  const rows = ([1, 2] as const).map((stage) => {
    const revealed = inStage(stage)
    const leaked = stage === 1 ? shown.filter((o) => o.secret) : []
    const crowded = Math.max(5, revealed.length) + leaked.length > 5
    const card = (o: RevealedObjective) => <Objective key={o.id} screen={screen} objective={o} stage={stage} wide={wide} crowded={crowded} />
    const blanks = Array.from({ length: Math.max(0, 5 - revealed.length) }, (_, i) => <Unrevealed key={`blank-${i}`} stage={stage} wide={wide} />)
    return [...revealed.map(card), ...blanks, ...leaked.map(card)]
  })
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: wide ? '10px' : '5px' }}>
      {rows.map((row, i) => (
        <Box key={i} sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: upright ? 'repeat(auto-fill, minmax(110px, 1fr))' : `repeat(${row.length}, minmax(0, 1fr))`, gridAutoRows: upright ? 'minmax(96px, auto)' : undefined, gap: wide ? '10px' : '5px' }}>{row}</Box>
      ))}
    </Box>
  )
}
