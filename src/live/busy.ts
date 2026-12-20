import { useEffect, useId, useSyncExternalStore } from 'react'

const busy = new Set<string>()
const listeners = new Set<() => void>()
let reloading = false
const emit = () => listeners.forEach((listener) => listener())

export function useBusy(active: boolean): void {
  const id = useId()
  useEffect(() => {
    if (!active) return undefined
    busy.add(id)
    emit()
    return () => {
      busy.delete(id)
      emit()
      if (reloading && busy.size === 0) window.location.reload()
    }
  }, [active, id])
}

export function reloadWhenSafe(immediately: boolean): void {
  reloading = true
  emit()
  if (immediately || busy.size === 0) window.location.reload()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useReloading = () => useSyncExternalStore(subscribe, () => reloading)
