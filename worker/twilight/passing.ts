export interface Keep { playerId: string; card: string; madeBy: 'player' | 'site' }
export type MayKeep = (kept: readonly string[], card: string) => boolean
export interface Table { players: readonly string[]; step: 1 | -1; hands: readonly (readonly string[])[]; mayKeep: MayKeep }

export function passing({ players, step, hands, mayKeep }: Table, keeps: readonly Keep[]) {
  const waiting = players.map((_, i) => (hands[i]?.length ? [[...hands[i]!]] : []))
  const kept: string[][] = players.map(() => [])
  const chosen = players.map((id) => keeps.filter((k) => k.playerId === id).map((k) => k.card))
  const next = (at: number) => (at + step + players.length) % players.length
  for (let moved = true; moved; ) {
    moved = false
    players.forEach((_, at) => {
      const hand = waiting[at]![0]
      if (!hand) return
      const open = hand.some((card) => mayKeep(kept[at]!, card))
      const card = open ? chosen[at]![kept[at]!.length] : undefined
      if (open && card === undefined) return
      waiting[at]!.shift()
      if (card !== undefined) kept[at]!.push(card)
      const rest = hand.filter((c) => c !== card)
      if (rest.length > 0) waiting[next(at)]!.push(rest)
      moved = true
    })
  }
  return {
    handOf: (id: string) => waiting[players.indexOf(id)]?.[0] ?? null,
    keptBy: (id: string) => kept[players.indexOf(id)] ?? [],
    choosing: players.filter((_, at) => waiting[at]!.length > 0),
    nextAfter: (id: string) => players[next(players.indexOf(id))]!,
    finished: waiting.every((queue) => queue.length === 0),
  }
}

export function withForced(table: Table, keeps: readonly Keep[]): Keep[] {
  const out = [...keeps]
  for (;;) {
    const now = passing(table, out)
    const forced = now.choosing.flatMap((playerId) => {
      const open = now.handOf(playerId)!.filter((card) => table.mayKeep(now.keptBy(playerId), card))
      return open.length === 1 ? [{ playerId, card: open[0]!, madeBy: 'site' as const }] : []
    })
    if (forced.length === 0) return out
    out.push(...forced)
  }
}

export type Passed = ReturnType<typeof passing>
