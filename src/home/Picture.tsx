import { Box } from '@mui/material'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

export function Picture({ label, children, sx }: { label: string; children: ReactNode; sx?: object }) {
  return (
    <Box role="img" aria-label={label} sx={sx}>
      <Box inert sx={{ height: '100%' }}>{children}</Box>
    </Box>
  )
}

const canWatch = typeof IntersectionObserver !== 'undefined'

export function WhenNear({ children, sx }: { children: ReactNode; sx?: object }) {
  const place = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(!canWatch)
  useEffect(() => {
    if (near || !place.current) return
    const watch = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '800px' })
    watch.observe(place.current)
    return () => watch.disconnect()
  }, [near])
  return <Box ref={place} sx={sx}>{near && children}</Box>
}

export function Scaled({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const fit = () => setScale(element.clientWidth / width)
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(fit)
    watch.observe(element)
    return () => watch.disconnect()
  }, [width])
  return (
    <Box ref={frame} sx={{ position: 'relative', width: '100%', aspectRatio: `${width} / ${height}`, overflow: 'hidden' }}>
      <Box sx={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden', transformOrigin: '0 0' }} style={{ transform: `scale(${scale})` }}>{children}</Box>
    </Box>
  )
}
