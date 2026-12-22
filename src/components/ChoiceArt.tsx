import type { ReactNode, SVGProps } from 'react'
import { type Style, styleSlots } from '../../worker/milty/styles.ts'
import { SLICE_AT } from '../milty/miltyModel.ts'
import { gold, paper } from '../theme.ts'

export type ArtName =
  | 'steps' | 'twilightsFall' | 'twilightsFallMilty' | 'milty'
  | 'refBalanced' | 'refRandom'
  | 'styleMilty' | 'styleEq' | 'styleNucleus'
  | 'miltyPool' | 'miltyBans'
  | 'selection' | 'banRank' | 'assigned'
  | 'mapTable' | 'mapPlayers' | 'mapOrganiser'
  | 'seatsRandom' | 'seatsManual'
  | 'speakerDraft' | 'speakerRandom' | 'speakerOrganiser' | 'speakerTable'
  | 'coloursFaction' | 'coloursPlayers' | 'coloursRandom'

const TINT = 'rgba(226,180,90,0.28)'
const PAPER = paper
const RED = '#D9534F'
const BLUE = '#4A7FD9'
const YELLOW = '#E2C84A'
const DASH = { strokeDasharray: '3 3', opacity: 0.7 }
const FULL = { fill: TINT }
const HOME = { fill: gold }

const hexPts = (cx: number, cy: number, r: number) =>
  [0, 1, 2, 3, 4, 5].map((i) => `${(cx + r * Math.cos((Math.PI / 3) * i)).toFixed(1)},${(cy + r * Math.sin((Math.PI / 3) * i)).toFixed(1)}`).join(' ')

const starPts = (cx: number, cy: number, outer: number, inner: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const d = i % 2 ? inner : outer
    return `${(cx + d * Math.cos(angle)).toFixed(1)},${(cy + d * Math.sin(angle)).toFixed(1)}`
  }).join(' ')

const Hx = ({ cx, cy, ...props }: { cx: number; cy: number } & Omit<SVGProps<SVGPolygonElement>, 'cx' | 'cy' | 'points'>) => <polygon points={hexPts(cx, cy, 7)} {...props} />

const Tx = ({ x, y, children, size = 8 }: { x: number; y: number; children: ReactNode; size?: number }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="700" fontFamily="Inter, sans-serif" fill={gold} stroke="none">
    {children}
  </text>
)

const Die = ({ x, y, s = 16 }: { x: number; y: number; s?: number }) => (
  <g>
    <rect x={x} y={y} width={s} height={s} rx="3" fill={PAPER} />
    {[0.28, 0.5, 0.72].map((f) => (
      <circle key={f} cx={x + s * f} cy={y + s * f} r={s * 0.09} fill={gold} stroke="none" />
    ))}
  </g>
)

const Token = ({ cx, cy }: { cx: number; cy: number }) => (
  <g>
    <circle cx={cx} cy={cy} r="11" fill={TINT} />
    <polygon points={starPts(cx, cy, 6, 2.6)} fill={gold} stroke="none" />
  </g>
)

const Disc = ({ cx, cy, colour, r = 7 }: { cx: number; cy: number; colour: string; r?: number }) => (
  <circle cx={cx} cy={cy} r={r} fill={colour} stroke="rgba(255,255,255,0.55)" />
)

const Table = () => (
  <g>
    <path d="M28 42 H92" />
    <path d="M38 42 V56 M82 42 V56" />
  </g>
)

const Person = ({ cx, cy }: { cx: number; cy: number }) => (
  <>
    <circle cx={cx} cy={cy} r="5" />
    <path d={`M${cx - 10} ${cy + 20} a10 10 0 0 1 20 0`} />
  </>
)

const ring = (cx: number, cy: number, radius: number, n: number, draw: (x: number, y: number, i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return draw(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), i)
  })

const SliceShape = ({ style }: { style: Style }) => (
  <g>
    {SLICE_AT.map(([q, r], slot) => (
      <Hx key={slot} cx={60 + 10.5 * q} cy={44 + 12.12 * (r + q / 2)} {...(styleSlots[style].includes(slot) ? FULL : DASH)} />
    ))}
    <Hx cx={60} cy={44} {...HOME} />
  </g>
)

const FactionCard = ({ x, fill = PAPER }: { x: number; fill?: string }) => <rect x={x} y="21" width="14" height="20" rx="2" fill={fill} />

const art: Record<ArtName, () => ReactNode> = {
  steps: () => (
    <g>
      <path d="M31 32 H41 M55 32 H65 M79 32 H89" />
      {[24, 48, 72, 96].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="32" r="7" fill={i === 0 ? TINT : 'none'} />
          <Tx x={x} y={35}>
            {i + 1}
          </Tx>
        </g>
      ))}
    </g>
  ),
  twilightsFall: () => (
    <g>
      <path d="M44 44 a16 16 0 0 1 32 0" fill={TINT} />
      <path d="M28 44 H92 M44 50 H76 M52 56 H68" />
      <path d="M60 23 V17 M74.8 29.2 L79.1 24.9 M45.2 29.2 L40.9 24.9 M80.3 38.6 L86.1 37 M39.7 38.6 L33.9 37" />
    </g>
  ),
  twilightsFallMilty: () => (
    <g>
      <path d="M16 40 a14 14 0 0 1 28 0" fill={TINT} />
      <path d="M12 40 H48 M20 46 H40" />
      <path d="M30 18 V12 M40.5 22.5 L44.7 18.3 M19.5 22.5 L15.3 18.3" />
      <g transform="translate(40 4) scale(0.8)">
        <SliceShape style="milty" />
      </g>
    </g>
  ),
  refBalanced: () => (
    <g>
      {[14, 22, 30].map((height, i) => (
        <rect key={height} x={28 + i * 24} y={52 - height} width="16" height={height} rx="2" fill={i === 2 ? gold : PAPER} />
      ))}
    </g>
  ),
  refRandom: () => (
    <g>
      {[16, 36, 56].map((x, i) => (
        <rect key={x} x={x} y="19" width="16" height="26" rx="2" fill={i === 1 ? gold : PAPER} />
      ))}
      <Die x={82} y={24} />
    </g>
  ),
  milty: () => (
    <g>
      <rect x="3" y="19" width="38" height="26" rx="2.5" fill={TINT} />
      <polygon points={starPts(12, 28, 5, 2.2)} fill={gold} stroke="none" />
      <path d="M21 26 H35 M21 31 H31 M9 38 H35" opacity="0.8" />
      <path d="M46 32 H52 M49 29 V35 M83 32 H89 M86 29 V35" />
      <polygon points={hexPts(68, 32, 12)} fill={TINT} />
      <circle cx="68" cy="32" r="3.5" />
      <circle cx="105" cy="32" r="10" fill={TINT} />
      <Tx x={105} y={35.5} size={10}>
        1
      </Tx>
    </g>
  ),
  styleMilty: () => <SliceShape style="milty" />,
  styleEq: () => <SliceShape style="eq" />,
  styleNucleus: () => <SliceShape style="nucleus" />,
  miltyPool: () => (
    <g>
      {[17, 35, 53, 71, 89].map((x, i) => (
        <FactionCard key={x} x={x} fill={i === 2 ? gold : PAPER} />
      ))}
      <Die x={54} y={46} s={12} />
    </g>
  ),
  miltyBans: () => (
    <g>
      <circle cx="28" cy="31" r="11" />
      <path d="M20.2 23.2 L35.8 38.8" />
      <path d="M48 31 H60 M56 27 L60 31 L56 35" />
      {[68, 86].map((x, i) => (
        <FactionCard key={x} x={x} fill={i === 0 ? gold : PAPER} />
      ))}
    </g>
  ),
  selection: () => (
    <g>
      <rect x="51" y="18" width="18" height="26" rx="2" fill={PAPER} transform="rotate(-20 60 62)" />
      <rect x="51" y="18" width="18" height="26" rx="2" fill={PAPER} transform="rotate(20 60 62)" />
      <rect x="51" y="16" width="18" height="26" rx="2" fill={gold} />
    </g>
  ),
  banRank: () => (
    <g>
      <circle cx="30" cy="32" r="11" />
      <path d="M22.2 24.2 L37.8 39.8" />
      <Tx x={56} y={24}>
        1
      </Tx>
      <Tx x={56} y={35}>
        2
      </Tx>
      <Tx x={56} y={46}>
        3
      </Tx>
      <rect x="63" y="18.5" width="38" height="5" rx="2.5" fill={gold} />
      <rect x="63" y="29.5" width="27" height="5" rx="2.5" fill={TINT} />
      <rect x="63" y="40.5" width="17" height="5" rx="2.5" fill={TINT} />
    </g>
  ),
  assigned: () => (
    <g>
      <Person cx={34} cy={24} />
      <path d="M52 32 H68 M64 28 L68 32 L64 36" />
      <rect x="76" y="19" width="18" height="26" rx="2" fill={gold} />
    </g>
  ),
  mapPlayers: () => (
    <g>
      <Hx cx={60} cy={19.9} {...FULL} />
      <Hx cx={60} cy={44.1} {...FULL} />
      <Hx cx={49.5} cy={25.9} {...FULL} />
      <Hx cx={49.5} cy={38.1} {...FULL} />
      <Hx cx={70.5} cy={38.1} {...DASH} />
      <Hx cx={70.5} cy={25.9} {...DASH} />
      <path d="M67.5 25.9 H73.5 M70.5 22.9 V28.9" />
      <Hx cx={60} cy={32} {...HOME} />
    </g>
  ),
  mapOrganiser: () => (
    <g>
      <Person cx={32} cy={24} />
      <path d="M50 32 H62 M58 28 L62 32 L58 36" />
      <Hx cx={78} cy={25.9} {...FULL} />
      <Hx cx={78} cy={38.1} {...FULL} />
      <Hx cx={88.5} cy={32} {...HOME} />
      <Hx cx={88.5} cy={44.1} {...DASH} />
    </g>
  ),
  mapTable: () => (
    <g>
      <Table />
      <Hx cx={44} cy={35} {...FULL} />
      <Hx cx={60} cy={35} {...FULL} />
      <Hx cx={76} cy={35} {...FULL} />
    </g>
  ),
  seatsRandom: () => (
    <g>
      <circle cx="60" cy="32" r="14" />
      {ring(60, 32, 22, 6, (x, y, i) => (
        <circle key={i} cx={x} cy={y} r="3.5" fill={TINT} />
      ))}
      <Die x={53} y={25} s={14} />
    </g>
  ),
  seatsManual: () => (
    <g>
      <circle cx="60" cy="32" r="11" />
      {ring(60, 32, 21.5, 6, (x, y, i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="5.5" fill={i === 0 ? gold : TINT} />
          {i > 0 && (
            <Tx x={x} y={y + 2.4} size={6.5}>
              {i + 1}
            </Tx>
          )}
        </g>
      ))}
      <text x="60" y="12.9" textAnchor="middle" fontSize="6.5" fontWeight="700" fontFamily="Inter, sans-serif" fill={PAPER} stroke="none">
        1
      </text>
    </g>
  ),
  speakerDraft: () => (
    <g>
      <Tx x={24} y={24}>
        1
      </Tx>
      <Tx x={24} y={35}>
        2
      </Tx>
      <Tx x={24} y={46}>
        3
      </Tx>
      <rect x="31" y="18.5" width="30" height="5" rx="2.5" fill={TINT} />
      <rect x="31" y="29.5" width="30" height="5" rx="2.5" fill={TINT} />
      <rect x="31" y="40.5" width="30" height="5" rx="2.5" fill={gold} />
      <path d="M65 43 q10 0 14 -5" />
      <Token cx={92} cy={32} />
    </g>
  ),
  speakerRandom: () => (
    <g>
      <Token cx={48} cy={32} />
      <Die x={68} y={24} />
    </g>
  ),
  speakerOrganiser: () => (
    <g>
      <Person cx={34} cy={24} />
      <path d="M52 32 H70 M66 28 L70 32 L66 36" />
      <Token cx={88} cy={32} />
    </g>
  ),
  speakerTable: () => (
    <g>
      <Table />
      <Token cx={60} cy={30} />
    </g>
  ),
  coloursFaction: () => (
    <g>
      <rect x="30" y="19" width="18" height="26" rx="2" fill={TINT} />
      <polygon points={starPts(39, 32, 5, 2.2)} fill={gold} stroke="none" />
      <path d="M55 32 H71 M67 28 L71 32 L67 36" />
      <Disc cx={86} cy={32} colour={RED} r={9} />
    </g>
  ),
  coloursPlayers: () => (
    <g>
      <Disc cx={40} cy={27} colour={RED} />
      <Disc cx={60} cy={27} colour={BLUE} />
      <Disc cx={80} cy={27} colour={YELLOW} />
      <Tx x={40} y={49}>
        1
      </Tx>
      <Tx x={60} y={49}>
        2
      </Tx>
      <Tx x={80} y={49}>
        3
      </Tx>
    </g>
  ),
  coloursRandom: () => (
    <g>
      <Disc cx={38} cy={32} colour={RED} />
      <Disc cx={49} cy={32} colour={BLUE} />
      <Disc cx={60} cy={32} colour={YELLOW} />
      <Die x={74} y={24} />
    </g>
  ),
}

export function ChoiceArt({ name }: { name: ArtName }) {
  return (
    <svg viewBox="0 0 120 64" width="150" height="80" fill="none" stroke={gold} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
      {art[name]()}
    </svg>
  )
}
