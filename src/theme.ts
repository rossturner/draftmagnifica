import { createTheme } from '@mui/material/styles'

export const gold = '#E2B45A'
export const navy = '#0A0E19'
export const outline = 'rgba(226,180,90,0.22)'
export const cinzel = '"Cinzel", serif'
export const ownRow = 'rgba(226,180,90,0.08)'
export const chosenTile = 'rgba(226,180,90,0.14)'
export const paper = '#131A2B'
export const homeBand = '#0E1424'
export const chosenCard = 'rgba(226,180,90,0.06)'
export const chosenArt = 'rgba(226,180,90,0.10)'

export const blackEdge = '#6B7280'

export const phone = '@media (max-width: 719.95px)'
export const wide = '@media (min-width: 720px)'

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: gold },
    secondary: { main: '#6CC7E6' },
    background: { default: navy, paper },
    divider: outline,
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: '"Inter Variable", "Inter", sans-serif',
    h4: { fontFamily: cinzel, fontWeight: 600, letterSpacing: '0.04em' },
    h5: { fontFamily: cinzel, fontWeight: 600, letterSpacing: '0.03em', fontSize: '1.3rem', lineHeight: 1.3 },
    h6: { fontFamily: cinzel, fontWeight: 600, letterSpacing: '0.04em' },
    overline: { letterSpacing: '0.14em', fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
    body1: { lineHeight: 1.6 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiCard: { defaultProps: { variant: 'outlined' } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'transparent' },
      styleOverrides: { root: { borderBottom: `1px solid ${outline}`, backgroundColor: paper } },
    },
    MuiAlert: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { backgroundColor: 'rgba(255,255,255,0.03)' } },
    },
  },
})

export const playerColours: Record<string, string> = {
  red: '#D32F2F',
  blue: '#1E6FD9',
  yellow: '#F2C230',
  purple: '#7E3FB2',
  green: '#2E8B45',
  black: '#1C1C1C',
  orange: '#EF7D1A',
  pink: '#E85A9B',
  grey: '#9AA0A6',
}

export function colourRing(colourId: string | null | undefined, width = 3) {
  const colour = colourId ? playerColours[colourId] : undefined
  if (!colour) return {}
  return { border: `${width}px solid ${colour}`, boxShadow: colourId === 'black' ? `0 0 0 1.5px ${blackEdge}` : 'none' }
}

export const ringed = (colourId: string | null | undefined, width?: number) => ({ display: 'inline-flex', p: '3px', borderRadius: '50%', bgcolor: navy, ...colourRing(colourId, width) })
