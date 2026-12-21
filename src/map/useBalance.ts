import { useEffect, useState } from 'react'
import { balance } from '../../worker/map/deal.ts'
import type { GameMap } from '../../worker/map/spaces.ts'
import { chance, type Working } from './useMapEditor.ts'

type Run = { rev: number; steps: number; search: Iterator<GameMap | null> }

export function useBalance(now: Working, rev: number, change: (update: (now: Working) => Working) => void, amend: (update: (now: Working) => Working) => void) {
  const [run, setRun] = useState<Run | null>(null)
  const running = run !== null && run.rev === rev
  useEffect(() => {
    if (!run || !running) return
    const timer = setTimeout(() => {
      const { done, value: better } = run.search.next()
      if (done) return setRun(null)
      if (!better) return setRun({ ...run })
      const next = { ...now, map: better }
      if (run.steps === 0) change(() => next)
      else amend(() => next)
      setRun({ ...run, rev: rev + 1, steps: run.steps + 1 })
    }, 5)
    return () => clearTimeout(timer)
  }, [run, running, now, rev, change, amend])
  return {
    running,
    toggle: () => setRun(running ? null : { rev, steps: 0, search: balance(now.map, new Set(now.locked), now.weights, chance) }),
  }
}
