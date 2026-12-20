import { Alert } from '@mui/material'
import { copy } from '../copy.ts'
import { useReloading } from './busy.ts'

export function LiveStatus({ status }: { status: 'connected' | 'lost' }) {
  const reloading = useReloading()
  if (reloading) return <Alert severity="info" sx={{ mb: 2 }}>{copy.live.newVersion}</Alert>
  return status === 'lost' ? <Alert severity="warning" sx={{ mb: 2 }}>{copy.live.lost}</Alert> : null
}
