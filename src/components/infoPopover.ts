export const infoPopover = (label: string | undefined, maxWidth: number) =>
  ({
    anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
    transformOrigin: { vertical: 'top', horizontal: 'center' },
    slotProps: { paper: { role: 'dialog', 'aria-label': label, sx: { p: 2, maxWidth, border: 1, borderColor: 'divider' } } },
  }) as const
