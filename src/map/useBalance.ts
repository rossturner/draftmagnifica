import { useEffect, useState } from 'react'
import { bestSwap } from '../../worker/map/deal.ts'
import type { Working } from './useMapEditor.ts'

type Run = { rev: number; steps: number }

export function useBalance(now: Working, rev: number, change: (update: (now: Working) => Working) => void, amend: (update: (now: Working) => Working) => void, onDone: () => void) {
  const [run, setRun] = useState<Run | null>(null)
  const running = run !== null && run.rev === rev
  useEffect(() => {
    if (!run || !running) return
    const timer = setTimeout(() => {
      const better = bestSwap(now.map, new Set(now.locked), new Set(now.off))
      if (!better) {
        setRun(null)
        onDone()
        return
      }
      const next = { ...now, map: better }
      if (run.steps === 0) change(() => next)
      else amend(() => next)
      setRun({ rev: rev + 1, steps: run.steps + 1 })
    }, 20)
    return () => clearTimeout(timer)
  }, [run, running, now, rev, change, amend, onDone])
  return {
    running,
    toggle: () => setRun(running ? null : { rev, steps: 0 }),
  }
}
