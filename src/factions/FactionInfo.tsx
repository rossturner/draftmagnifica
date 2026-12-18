import { Box, Link, Popover, Stack, Typography } from '@mui/material'
import { type ReactNode, useCallback, useState } from 'react'
import { copy } from '../copy.ts'
import { useCatalogue } from '../queries.ts'
import { FactionInfoContext } from './context.ts'
import { factionIcon, factionLinks } from './links.ts'

export function FactionInfo({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ factionId: string; anchor: HTMLElement } | null>(null)
  const { data: catalogue } = useCatalogue()
  const open = useCallback(
    (factionId: string, anchor: HTMLElement) => {
      if (catalogue) setShown({ factionId, anchor })
    },
    [catalogue],
  )
  const faction = catalogue?.factions.find((f) => f.id === shown?.factionId)
  const expansion = catalogue?.expansions.find((e) => e.id === faction?.expansionId)
  const links = faction && factionLinks[faction.id]
  return (
    <FactionInfoContext.Provider value={open}>
      {children}
      <Popover
        open={!!shown && !!faction}
        anchorEl={shown?.anchor}
        onClose={() => setShown(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { role: 'dialog', 'aria-label': faction?.name, sx: { p: 2, maxWidth: 320, border: 1, borderColor: 'divider' } } }}
      >
        {faction && (
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <img src={factionIcon(faction.id)} alt="" width={56} height={56} />
              <Box>
                <Typography variant="h6" component="p" sx={{ lineHeight: 1.2 }}>
                  {faction.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {expansion?.name}
                </Typography>
              </Box>
            </Stack>
            {links && (
              <Link href={links.reference} target="_blank" rel="noreferrer">
                {`${copy.faction.reference} ${copy.symbols.external}`}
              </Link>
            )}
            {links?.wiki && (
              <Link href={links.wiki} target="_blank" rel="noreferrer">
                {`${copy.faction.wiki} ${copy.symbols.external}`}
              </Link>
            )}
          </Stack>
        )}
      </Popover>
    </FactionInfoContext.Provider>
  )
}
