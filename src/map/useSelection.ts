import { useState } from 'react'

type Pick = { key: string | null; swapFrom: string | null; at: number | null; reveal: object | null }

export function useSelection(rev: number, known: (key: string) => boolean) {
  const [pick, setPick] = useState<Pick>({ key: null, swapFrom: null, at: null, reveal: null })
  const selected = pick.key !== null && known(pick.key) ? pick.key : null
  const swapFrom = pick.swapFrom !== null && pick.at === rev && known(pick.swapFrom) ? pick.swapFrom : null
  return {
    selected,
    swapFrom,
    reveal: pick.reveal,
    select: (key: string | null) => setPick({ key, swapFrom: null, at: rev, reveal: null }),
    show: (key: string) => setPick({ key, swapFrom: null, at: rev, reveal: {} }),
    startSwap: () => setPick((p) => ({ ...p, swapFrom: selected, at: rev })),
    cancelSwap: () => setPick((p) => ({ ...p, swapFrom: null })),
  }
}
