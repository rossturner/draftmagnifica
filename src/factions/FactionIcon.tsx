import { InfoIcon } from '../components/InfoIcon.tsx'
import { copy } from '../copy.ts'
import { useCatalogue } from '../queries.ts'
import { useFactionInfo } from './context.ts'
import { factionIcon } from './links.ts'
import { inSentence } from './names.ts'

export function FactionIcon({ factionId, size = 28 }: { factionId: string; size?: number }) {
  const open = useFactionInfo()
  const { data: catalogue } = useCatalogue()
  const name = catalogue?.factions.find((f) => f.id === factionId)?.name
  const label = name ? copy.faction.about(inSentence(name)) : copy.faction.aboutUnnamed
  return <InfoIcon label={label} src={factionIcon(factionId)} size={size} onOpen={(anchor) => open(factionId, anchor)} />
}
