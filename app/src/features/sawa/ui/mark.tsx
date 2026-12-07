import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg'

/**
 * The Sawa mark: a jade ticket with a notch on each side, and two equal bars offset like two
 * sides passing each other. The notches sit level with the gap between the bars, the seam between
 * the two people. Same geometry as brand/sawa-mark.svg.
 */
export function SawaMark({ size = 36 }: { size?: number }) {
  return (
    <Svg accessibilityLabel="Sawa" height={size} viewBox="0 0 100 100" width={size}>
      <Defs>
        <Mask id="sawa-notches">
          <Rect fill="#fff" height={100} width={100} />
          <Circle cx={4} cy={50} fill="#000" r={8} />
          <Circle cx={96} cy={50} fill="#000" r={8} />
        </Mask>
      </Defs>
      <Rect fill="#0B7A55" height={92} mask="url(#sawa-notches)" rx={28} width={92} x={4} y={4} />
      <Rect fill="#FFFFFF" height={15} rx={7.5} width={50} x={18} y={29.5} />
      <Rect fill="#F0B429" height={15} rx={7.5} width={50} x={32} y={55.5} />
    </Svg>
  )
}
