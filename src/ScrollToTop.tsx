import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

export function ScrollToTop() {
  const { pathname } = useLocation()
  const how = useNavigationType()
  const last = useRef(pathname)
  useLayoutEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    if (how !== 'POP') window.scrollTo(0, 0)
  }, [pathname, how])
  return null
}
