// Generates every Sawa brand asset from one definition of the mark: the vector logo files in
// brand/, and the app icon, Android adaptive icon layers, splash image and favicon in
// app/assets/images/. Run from the repo root:
//
//   npm i --no-save @resvg/resvg-js@2 opentype.js@1 && node brand/generate.mjs
//
// Needs app/node_modules installed (for the Bricolage Grotesque font file).
import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const IMG = `${ROOT}/app/assets/images`
const BRAND = `${ROOT}/brand`
mkdirSync(BRAND, { recursive: true })

const JADE = '#0B7A55'
const MARIGOLD = '#F0B429'
const INK = '#10231C'
const INK_DARK = '#E6EFEA'
const W = '#FFFFFF'

const font = opentype.loadSync(
  `${ROOT}/app/node_modules/@expo-google-fonts/bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf`,
)

// The bars: two equal pills offset like two sides passing each other. Their gap is the seam.
const BAR = { t: 15, len: 50, shift: 14, gap: 11 }
function bars(top = W, bottom = MARIGOLD, { t, len, shift, gap } = BAR) {
  const y1 = 50 - gap / 2 - t
  const y2 = 50 + gap / 2
  const x1 = 50 - len / 2 - shift / 2
  const x2 = 50 - len / 2 + shift / 2
  return `<rect x="${x1}" y="${y1}" width="${len}" height="${t}" rx="${t / 2}" fill="${top}"/><rect x="${x2}" y="${y2}" width="${len}" height="${t}" rx="${t / 2}" fill="${bottom}"/>`
}

// The mark: a jade ticket tile with a notch on each side, level with the seam.
const markInner = `<mask id="sawa-notches"><rect width="100" height="100" fill="#fff"/><circle cx="4" cy="50" r="8" fill="#000"/><circle cx="96" cy="50" r="8" fill="#000"/></mask><rect x="4" y="4" width="92" height="92" rx="28" fill="${JADE}" mask="url(#sawa-notches)"/>${bars()}`
const svg = (w, h, vb, inner, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}"${extra}>${inner}</svg>`

function png(svgText, size, file) {
  const out = new Resvg(svgText, { fitTo: { mode: 'width', value: size } }).render().asPng()
  writeFileSync(file, out)
  console.log('wrote', file.replace(ROOT + '/', ''), size)
}

// --- Vector brand files -----------------------------------------------------------------------
const markSvg = svg(100, 100, '0 0 100 100', markInner)
writeFileSync(`${BRAND}/sawa-mark.svg`, markSvg + '\n')

// Lockup: mark + "sawa" in Bricolage Grotesque ExtraBold, converted to outlines (no font needed).
function lockup(textColor) {
  const path = font.getPath('sawa', 0, 0, 100, { kerning: true })
  const bb = path.getBoundingBox()
  const textH = bb.y2 - bb.y1
  const markSize = 120
  const scale = 96 / textH
  const textW = (bb.x2 - bb.x1) * scale
  const gap = 34
  const width = Math.ceil(markSize + gap + textW + 4)
  const height = markSize
  const ty = (markSize - 96) / 2 + 4
  const inner = `<svg width="${markSize}" height="${markSize}" viewBox="0 0 100 100">${markInner}</svg><g transform="translate(${markSize + gap - bb.x1 * scale} ${ty - bb.y1 * scale}) scale(${scale})"><path d="${path.toPathData(2)}" fill="${textColor}"/></g>`
  return svg(width, height, `0 0 ${width} ${height}`, inner)
}
writeFileSync(`${BRAND}/sawa-logo.svg`, lockup(INK) + '\n')
writeFileSync(`${BRAND}/sawa-logo-dark.svg`, lockup(INK_DARK) + '\n')
png(lockup(INK), 1200, `${BRAND}/sawa-logo.png`)
png(lockup(INK_DARK), 1200, `${BRAND}/sawa-logo-dark.png`)
png(markSvg, 512, `${BRAND}/sawa-mark-512.png`)

// --- App icons ----------------------------------------------------------------------------------
// Legacy/iOS icon: full-bleed jade square (the OS rounds it), bars centred. No transparency.
const iconSvg = svg(100, 100, '0 0 100 100', `<rect width="100" height="100" fill="${JADE}"/>${bars()}`)
png(iconSvg, 1024, `${IMG}/icon.png`)

// Android adaptive icon: 108dp canvas, 72dp visible, 66dp safe circle. Scale the bars into it.
const S = 72 / 108
const inSafeZone = (inner) => `<g transform="translate(50 50) scale(${S}) translate(-50 -50)">${inner}</g>`
png(svg(100, 100, '0 0 100 100', inSafeZone(bars())), 1024, `${IMG}/android-icon-foreground.png`)
png(svg(100, 100, '0 0 100 100', `<rect width="100" height="100" fill="${JADE}"/>`), 1024, `${IMG}/android-icon-background.png`)
// Themed (monochrome) icons use only the alpha channel: both bars solid.
png(svg(100, 100, '0 0 100 100', inSafeZone(bars(W, W))), 1024, `${IMG}/android-icon-monochrome.png`)

// Splash and favicon use the full mark with its notches.
png(markSvg, 512, `${IMG}/splash-icon.png`)
png(markSvg, 48, `${IMG}/favicon.png`)
