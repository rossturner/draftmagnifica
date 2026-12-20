import { phone, wide } from '../theme.ts'

const FEWEST_COLUMNS = 5
const CONTROL = 40
const GAP = 8
const LINE = CONTROL + GAP
const MOST_LINES = 2
const LEAST_MAP = 260
const MOST_MAP = 620
const REST_OF_STEP = 462
const PHONE_MAP = 'clamp(200px, 36vh, 300px)'
const PLACE_BAR = 2 * GAP + CONTROL + GAP
const CARD = 76
const CLEARANCE = 32

const roomy = '@media (min-width: 960px)'
const tallPhone = `${phone} and (min-height: 600px)`
const tooShort = (lines: number) => `(min-height: 600px) and (max-height: ${LEAST_MAP + REST_OF_STEP + lines * LINE}px)`
const shortWide = `${wide} and (max-width: 959.95px) and ${tooShort(MOST_LINES)}, (min-width: 960px) and ${tooShort(1)}`
const mapBeside = (lines: number) => `clamp(${LEAST_MAP}px, calc(100vh - ${REST_OF_STEP + lines * LINE}px), ${MOST_MAP}px)`

const stuckToTop = { position: 'sticky', top: 0, zIndex: 2 } as const
const stuckToBottom = { position: 'sticky', bottom: 0, zIndex: 2 } as const

export const mapHeight = { '--map-height': PHONE_MAP, [wide]: { '--map-height': mapBeside(MOST_LINES) }, [roomy]: { '--map-height': mapBeside(1) } }
export const stays = { whole: { [phone]: { display: 'contents' }, [shortWide]: stuckToTop }, map: { [tallPhone]: stuckToTop } }
export const placeBar = { [tallPhone]: stuckToBottom, [shortWide]: stuckToBottom, pt: `${2 * GAP}px`, pb: `${GAP}px` }
export const clearOfSticky = {
  [tallPhone]: { scrollMarginTop: `calc(${PHONE_MAP} + ${LINE + GAP + CLEARANCE}px)`, scrollMarginBottom: `${PLACE_BAR + CARD}px` },
  [shortWide]: { scrollMarginTop: `${LEAST_MAP + MOST_LINES * LINE + CLEARANCE}px`, scrollMarginBottom: `${PLACE_BAR + GAP}px` },
}
export const handOfSize = (count: number) => ({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 1, [wide]: { gridTemplateColumns: `repeat(${Math.max(count, FEWEST_COLUMNS)}, minmax(0, 1fr))` } })
