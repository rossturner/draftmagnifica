import { BottomNavigation, BottomNavigationAction, Box, Button, Paper, Stack, Typography } from '@mui/material'
import { type ReactNode, useState } from 'react'
import { copy } from '../copy.ts'

const TabIcon = ({ path }: { path: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    <path d={path} />
  </svg>
)

type Props<T extends string> = {
  title: string
  label: string
  tabs: readonly T[]
  labels: Record<T, string>
  icons: Record<T, string>
  tab: T
  onTab: (tab: T) => void
  tabsOnTop?: boolean
  details: (close: () => void) => ReactNode
  children: ReactNode
}

const alongTop = {
  height: 'auto',
  justifyContent: 'flex-start',
  gap: 3,
  bgcolor: 'transparent',
  '& .MuiBottomNavigationAction-root': { flex: 'none', flexDirection: 'row', gap: 1, minWidth: 0, minHeight: 48, px: 0.5, py: 0, borderBottom: 2, borderColor: 'transparent' },
  '& .MuiBottomNavigationAction-root.Mui-selected': { borderColor: 'primary.main' },
  '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': { fontSize: '1rem' },
}

export function TabbedPage<T extends string>({ title, label, tabs, labels, icons, tab, onTab, tabsOnTop = false, details, children }: Props<T>) {
  const [open, setOpen] = useState(false)
  const choices = (
    <BottomNavigation showLabels value={tab} onChange={(_, value: T) => onTab(value)} sx={tabsOnTop ? alongTop : { maxWidth: 720, mx: 'auto', bgcolor: 'transparent' }}>
      {tabs.map((key) => <BottomNavigationAction key={key} value={key} label={labels[key]} icon={<TabIcon path={icons[key]} />} sx={{ minWidth: 0, px: 0.5 }} />)}
    </BottomNavigation>
  )
  return (
    <Box sx={{ pb: tabsOnTop ? 0 : 10 }}>
      <Stack direction="row" sx={{ alignItems: 'center', mb: tabsOnTop ? 1 : 2, gap: 1 }}>
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1, minWidth: 0 }}>{title}</Typography>
        <Button variant="outlined" onClick={() => setOpen(true)}>{copy.play.details}</Button>
      </Stack>
      {tabsOnTop && (
        <Box component="nav" aria-label={label} sx={{ position: 'sticky', top: 0, zIndex: (theme) => theme.zIndex.appBar, bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider', mb: 3 }}>
          {choices}
        </Box>
      )}
      {children}
      {!tabsOnTop && (
        <Paper component="nav" aria-label={label} elevation={3} sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: (theme) => theme.zIndex.appBar, borderTop: 1, borderColor: 'divider', pb: 'env(safe-area-inset-bottom)' }}>
          {choices}
        </Paper>
      )}
      {open && details(() => setOpen(false))}
    </Box>
  )
}
