import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import type { Point } from './scene.ts'

export type Bounds = { left: number; right: number; top: number; bottom: number }
export type View = { x: number; y: number; k: number }
export type Size = { width: number; height: number }
type Options = {
  bounds: Bounds
  selectedAt: Point | null
  still?: boolean
  onSelect?: (key: string | null) => void
  canGrab?: (key: string, pointerType: string) => boolean
  onRelease?: (from: string, onto: string | null) => void
}

const SLOP = 8
const sizeOf = (element: HTMLElement): Size => ({ width: element.clientWidth || 600, height: element.clientHeight || 600 })
const showing = (v: View, at: Point, { width, height }: Size) => {
  const [w, h] = [width / 2, height / 2]
  const [dx, dy] = [Math.abs(v.x + v.k * at[0] - w), Math.abs(v.y + v.k * at[1] - h)]
  const [corner, side] = [100 * v.k, 86.6 * v.k]
  const slope = (x: number, y: number) => (x * Math.sqrt(3) + y) / 2
  return dx < w + corner && dy < h + side && slope(dx, dy) < slope(w, h) + side
}
const MARGIN = 8
const nudge = (low: number, high: number, limit: number) => {
  if (low >= 0 && high <= limit) return 0
  if (high - low > limit - 2 * MARGIN) return limit / 2 - (low + high) / 2
  return low < MARGIN ? MARGIN - low : limit - MARGIN - high
}
const shifted = (v: View, at: Point, size: Size): View => {
  const [x, y] = [v.x + v.k * at[0], v.y + v.k * at[1]]
  const [dx, dy] = [nudge(x - 100 * v.k, x + 100 * v.k, size.width), nudge(y - 86.6 * v.k, y + 86.6 * v.k, size.height)]
  return dx || dy ? { ...v, x: v.x + dx, y: v.y + dy } : v
}
const brought = (v: View, at: Point, size: Size): View =>
  showing(v, at, size) ? shifted(v, at, size) : { ...v, x: size.width / 2 - v.k * at[0], y: size.height / 2 - v.k * at[1] }
export const afterResize = (v: View, at: Point, before: Size, after: Size): View => (showing(v, at, before) ? shifted(v, at, after) : v)
const spaceUnder = (target: Element | null) => target?.closest('[data-space]')?.getAttribute('data-space') ?? null

export function useBoardView({ bounds: { left, right, top, bottom }, selectedAt, still = false, onSelect, canGrab, onRelease }: Options) {
  const frame = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.5 })
  const [fitted, setFitted] = useState(0.5)
  const zoomedIn = view.k > fitted * 1.001
  const fingers = useRef(new Map<number, Point>())
  const drag = useRef<{ moved: number; spread: number; tile: string | null }>({ moved: 0, spread: 0, tile: null })

  const fit = useCallback(() => {
    const width = frame.current?.clientWidth || 600
    const tall = frame.current?.clientHeight || 600
    const k = Math.min(width / (right - left + 20), tall / (bottom - top + 20))
    setFitted(k)
    setView({ k, x: width / 2 - (k * (left + right)) / 2, y: tall / 2 - (k * (top + bottom)) / 2 })
  }, [left, right, top, bottom])
  useEffect(fit, [fit])

  const zoom = useCallback((factor: number, at?: Point) => {
    setView((v) => {
      const centre = at ?? [(frame.current?.clientWidth ?? 0) / 2, (frame.current?.clientHeight ?? 0) / 2]
      const k = Math.min(2.2, Math.max(0.1, v.k * factor))
      return { k, x: centre[0] - ((centre[0] - v.x) * k) / v.k, y: centre[1] - ((centre[1] - v.y) * k) / v.k }
    })
  }, [])

  useEffect(() => {
    const element = frame.current
    if (!element || still) return
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey || event.deltaY === 0) return
      event.preventDefault()
      const box = element.getBoundingClientRect()
      zoom(Math.exp(-Math.max(-14, Math.min(14, event.deltaY)) / 100), [event.clientX - box.left, event.clientY - box.top])
    }
    const touch = (event: TouchEvent) => {
      if (event.touches.length > 1 && event.cancelable) event.preventDefault()
    }
    element.addEventListener('wheel', wheel, { passive: false })
    element.addEventListener('touchstart', touch, { passive: false })
    element.addEventListener('touchmove', touch, { passive: false })
    return () => {
      element.removeEventListener('wheel', wheel)
      element.removeEventListener('touchstart', touch)
      element.removeEventListener('touchmove', touch)
    }
  }, [zoom, still])

  const bring = useCallback((at: Point) => {
    const element = frame.current
    if (!element) return
    setView((v) => brought(v, at, sizeOf(element)))
  }, [])

  const latest = useRef({ fit, selectedAt })
  useEffect(() => {
    latest.current = { fit, selectedAt }
  })
  useEffect(() => {
    const element = frame.current
    if (!element || typeof ResizeObserver === 'undefined') return
    let before = sizeOf(element)
    const watch = new ResizeObserver(() => {
      const after = sizeOf(element)
      if (after.width === before.width && after.height === before.height) return
      const was = before
      before = after
      const { fit, selectedAt } = latest.current
      if (!selectedAt) return fit()
      setView((v) => afterResize(v, selectedAt, was, after))
    })
    watch.observe(element)
    return () => watch.disconnect()
  }, [])

  const apart = () => {
    const [a, b] = [...fingers.current.values()]
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  const down = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.set(event.pointerId, [event.clientX, event.clientY])
    const key = spaceUnder(event.target as Element)
    drag.current = { moved: 0, spread: apart(), tile: key && canGrab?.(key, event.pointerType) ? key : null }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const last = fingers.current.get(event.pointerId)
    if (!last) return
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      fingers.current.delete(event.pointerId)
      return
    }
    const [dx, dy] = [event.clientX - last[0], event.clientY - last[1]]
    fingers.current.set(event.pointerId, [event.clientX, event.clientY])
    drag.current.moved += Math.abs(dx) + Math.abs(dy)
    if (drag.current.moved < SLOP || drag.current.tile) return
    if (event.pointerType !== 'mouse' && fingers.current.size === 1 && !zoomedIn) return
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId)
    if (fingers.current.size === 1) return setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
    const [a, b] = [...fingers.current.values()] as [Point, Point]
    const box = event.currentTarget.getBoundingClientRect()
    const spread = apart()
    setView((v) => ({ ...v, x: v.x + dx / 2, y: v.y + dy / 2 }))
    if (drag.current.spread) zoom(spread / drag.current.spread, [(a[0] + b[0]) / 2 - box.left, (a[1] + b[1]) / 2 - box.top])
    drag.current.spread = spread
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId)
    const { tile, moved } = drag.current
    if (!tile || moved < SLOP) return
    onRelease?.(tile, spaceUnder(document.elementFromPoint(event.clientX, event.clientY)))
  }
  const choose = (event: { target: EventTarget }) => {
    if (drag.current.moved < SLOP) onSelect?.(spaceUnder(event.target as Element))
    drag.current.moved = 0
  }

  return {
    frame,
    view,
    zoomedIn,
    fit,
    zoom,
    bring,
    handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: (event: PointerEvent<HTMLDivElement>) => fingers.current.delete(event.pointerId), onClick: choose },
  }
}
