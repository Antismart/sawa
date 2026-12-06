import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'

/**
 * Onboarding illustrations, drawn in the app's own vocabulary: phones, the deal ticket and the
 * jade "=" disc. Vector, so they stay sharp at any size and follow light and dark mode.
 */

interface Palette {
  backdrop: string
  body: string
  screen: string
  detail: string
  faint: string
}

const JADE = '#0B7A55'
const JADE_SOFT = '#DCEFE6'
const MARIGOLD = '#F0B429'
const WHITE = '#FFFFFF'

function palette(dark: boolean): Palette {
  return dark
    ? { backdrop: '#123C2E', body: '#3A5248', detail: '#10231C', faint: '#C9D4CE', screen: '#F4F7F5' }
    : { backdrop: JADE_SOFT, body: '#10231C', detail: '#10231C', faint: '#C9D4CE', screen: WHITE }
}

type Props = { dark: boolean; size?: number }

/** The white "=" of the brand disc, centred on (cx, cy). */
function EqualsMark({ cx, cy, scale = 1 }: { cx: number; cy: number; scale?: number }) {
  const w = 16 * scale
  const h = 3.6 * scale
  const gap = 3.4 * scale
  return (
    <G>
      <Rect fill={WHITE} height={h} rx={h / 2} width={w} x={cx - w / 2} y={cy - gap - h / 2} />
      <Rect fill={WHITE} height={h} rx={h / 2} width={w} x={cx - w / 2} y={cy + gap - h / 2} />
    </G>
  )
}

function CheckBadge({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} fill={fill} r={r} stroke={WHITE} strokeWidth={3} />
      <Path
        d={`M ${cx - r * 0.42} ${cy + r * 0.02} L ${cx - r * 0.1} ${cy + r * 0.34} L ${cx + r * 0.45} ${cy - r * 0.3}`}
        fill="none"
        stroke={WHITE}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={r * 0.26}
      />
    </G>
  )
}

/** A phone: body, screen and speaker slot. Content is drawn in screen coordinates by the caller. */
function Phone({ p, x, y, w = 92, h = 168 }: { p: Palette; x: number; y: number; w?: number; h?: number }) {
  return (
    <G>
      <Rect fill={p.body} height={h} rx={18} width={w} x={x} y={y} />
      <Rect fill={p.screen} height={h - 22} rx={11} width={w - 12} x={x + 6} y={y + 14} />
      <Rect fill={p.screen} height={3} opacity={0.5} rx={1.5} width={18} x={x + w / 2 - 9} y={y + 6} />
    </G>
  )
}

// A fixed pseudo-random pattern, so the code on screen looks like a QR without being one.
const QR_BITS = ['0011010', '1010011', '0110101', '1101000', '0011110', '1000101', '0101011'].map((row) =>
  row.split('').map((b) => b === '1'),
)

function QrSketch({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  const cell = size / 11
  const finder = (fx: number, fy: number) => (
    <G key={`${fx}-${fy}`}>
      <Rect fill="none" height={cell * 3} stroke={color} strokeWidth={cell * 0.8} width={cell * 3} x={fx} y={fy} />
      <Rect fill={color} height={cell} width={cell} x={fx + cell} y={fy + cell} />
    </G>
  )
  return (
    <G>
      {finder(x, y)}
      {finder(x + cell * 7.6, y)}
      {finder(x, y + cell * 7.6)}
      {QR_BITS.flatMap((row, r) =>
        row.map((on, c) =>
          on ? (
            <Rect
              fill={color}
              height={cell * 0.9}
              key={`${r}-${c}`}
              rx={cell * 0.2}
              width={cell * 0.9}
              x={x + cell * (4 + (c % 4)) + (c > 3 ? cell * 3.2 : 0)}
              y={y + cell * (r + 3.6)}
            />
          ) : null,
        ),
      )}
    </G>
  )
}

/** 1. Two people meet: one phone shows an offer code, the other scans it. */
export function IllustrationMeet({ dark, size = 300 }: Props) {
  const p = palette(dark)
  return (
    <Svg
      accessibilityLabel="Two phones facing each other, one scanning the other's code"
      height={size * 0.82}
      viewBox="0 0 320 262"
      width={size}
    >
      <Circle cx={160} cy={140} fill={p.backdrop} r={112} />
      <Circle cx={262} cy={52} fill={MARIGOLD} r={7} />
      <Circle cx={56} cy={228} fill={MARIGOLD} opacity={0.6} r={5} />

      <G rotation={-8} origin="92, 140">
        <Phone p={p} x={46} y={56} />
        <QrSketch color={p.detail} size={58} x={63} y={92} />
        <Rect fill={JADE} height={14} rx={7} width={52} x={66} y={168} />
      </G>

      <G rotation={8} origin="228, 140">
        <Phone p={p} x={182} y={56} />
        {/* Viewfinder corners around a faint copy of the code being read */}
        <QrSketch color={p.faint} size={46} x={205} y={104} />
        <Path
          d="M200 104 v-10 h10 M246 94 h10 v10 M256 152 v10 h-10 M210 162 h-10 v-10"
          fill="none"
          stroke={JADE}
          strokeLinecap="round"
          strokeWidth={4}
        />
      </G>

      <Path
        d="M138 52 Q160 22 184 50"
        fill="none"
        stroke={JADE}
        strokeDasharray="5 6"
        strokeLinecap="round"
        strokeWidth={3}
      />
      <Path
        d="M176 48 L185 52 L187 42"
        fill="none"
        stroke={JADE}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={3}
      />
    </Svg>
  )
}

/** 2. Both phones fetch the price on their own and land on the same number. */
export function IllustrationSamePrice({ dark, size = 300 }: Props) {
  const p = palette(dark)
  const spark = (x: number) => `M${x} 128 L${x + 12} 118 L${x + 24} 124 L${x + 36} 106 L${x + 48} 112 L${x + 60} 96`
  const pill = (x: number) => (
    <G>
      <Rect fill={JADE_SOFT} height={20} rx={10} width={62} x={x} y={150} />
      <Circle cx={x + 10} cy={160} fill={JADE} r={8} />
      <EqualsMark cx={x + 10} cy={160} scale={0.42} />
      <Rect fill={p.detail} height={5} opacity={0.75} rx={2.5} width={34} x={x + 22} y={157.5} />
    </G>
  )
  return (
    <Svg
      accessibilityLabel="Two phones showing the same price chart and rate"
      height={size * 0.82}
      viewBox="0 0 320 262"
      width={size}
    >
      <Ellipse cx={160} cy={142} fill={p.backdrop} rx={138} ry={108} />
      <Circle cx={58} cy={46} fill={MARIGOLD} r={6} />

      <Phone p={p} x={40} y={50} />
      <Rect fill={p.faint} height={6} rx={3} width={40} x={54} y={76} />
      <Path d={spark(55)} fill="none" stroke={JADE} strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} />
      {pill(55)}

      <Phone p={p} x={188} y={50} />
      <Rect fill={p.faint} height={6} rx={3} width={40} x={202} y={76} />
      <Path d={spark(203)} fill="none" stroke={JADE} strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} />
      {pill(203)}

      {/* The shared result between them */}
      <Circle cx={160} cy={140} fill={JADE} r={30} stroke={p.backdrop} strokeWidth={6} />
      <EqualsMark cx={160} cy={140} scale={1.15} />
      <CheckBadge cx={126} cy={58} fill={JADE} r={13} />
      <CheckBadge cx={274} cy={58} fill={JADE} r={13} />
    </Svg>
  )
}

/** 3. One ticket, two signatures: both sides move together or not at all. */
export function IllustrationBothSign({ dark, size = 300 }: Props) {
  const p = palette(dark)
  const bar = (x: number, y: number, w: number, o = 1) => (
    <Rect fill={p.detail} height={9} opacity={o} rx={4.5} width={w} x={x} y={y} />
  )
  const coin = (cx: number, cy: number, fill: string) => (
    <G>
      <Circle cx={cx} cy={cy} fill={fill} r={21} />
      <Circle cx={cx} cy={cy} fill="none" opacity={0.55} r={13} stroke={WHITE} strokeWidth={3} />
    </G>
  )
  return (
    <Svg
      accessibilityLabel="A swap ticket with two signatures and a settled stamp"
      height={size * 0.82}
      viewBox="0 0 320 262"
      width={size}
    >
      <Circle cx={160} cy={136} fill={p.backdrop} r={114} />

      <G rotation={-5} origin="160, 136">
        <Rect fill={WHITE} height={192} rx={24} width={176} x={72} y={40} />
        {/* Notches and perforation: the seam between the two sides */}
        <Circle cx={72} cy={136} fill={p.backdrop} r={14} />
        <Circle cx={248} cy={136} fill={p.backdrop} r={14} />
        <Path d="M94 136 H226" stroke={p.faint} strokeDasharray="7 7" strokeLinecap="round" strokeWidth={3} />
        <Circle cx={160} cy={136} fill={JADE} r={15} stroke={WHITE} strokeWidth={4} />
        <EqualsMark cx={160} cy={136} scale={0.6} />

        {coin(112, 88, MARIGOLD)}
        {bar(142, 78, 70)}
        {bar(142, 94, 44, 0.35)}

        {coin(112, 184, JADE)}
        {bar(142, 174, 70)}
        {bar(142, 190, 44, 0.35)}
      </G>

      {/* Two signers */}
      <CheckBadge cx={238} cy={214} fill={MARIGOLD} r={18} />
      <CheckBadge cx={264} cy={214} fill={JADE} r={18} />

      {/* Settled stamp */}
      <G rotation={14} origin="252, 50">
        <Rect fill="none" height={34} rx={10} stroke={JADE} strokeWidth={4} width={66} x={219} y={33} />
        <Path
          d="M236 50 L246 59 L266 40"
          fill="none"
          stroke={JADE}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={5}
        />
      </G>
    </Svg>
  )
}
