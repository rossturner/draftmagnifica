import { useEffect } from 'react'
import { useNavigate } from 'react-router'

export function Navigator({ onReady }: { onReady: (navigate: (to: string) => void) => void }) {
  const navigate = useNavigate()
  useEffect(() => onReady(navigate), [navigate, onReady])
  return null
}
