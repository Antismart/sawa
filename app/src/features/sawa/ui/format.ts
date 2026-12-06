export function fmtAmount(n: number, maxSig = 6): string {
  if (!Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  const abs = Math.abs(n)
  if (abs >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (abs >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return n.toPrecision(Math.min(maxSig, 4)).replace(/\.?0+$/, '')
}

export function fmtFiat(n: number, code: string): string {
  return `${code.toUpperCase()} ${n.toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 0 : 2, minimumFractionDigits: 0 })}`
}

export function fmtTime(iso: string | number): string {
  const d = typeof iso === 'number' ? new Date(iso * 1000) : new Date(iso)
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function shortAddress(a: string): string {
  return `${a.slice(0, 4)}…${a.slice(-4)}`
}

/** Relative difference between two rates, as a percentage. */
export function driftPct(mine: number, theirs: number): number {
  return theirs === 0 ? 0 : ((mine - theirs) / theirs) * 100
}

/** $14.1M, $184k: pool depth at a glance. */
export function fmtUsdCompact(n: number): string {
  const units: [number, string][] = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'k'],
  ]
  for (const [size, suffix] of units) {
    if (Math.abs(n) >= size) return `$${(n / size).toFixed(n / size >= 100 ? 0 : 1)}${suffix}`
  }
  return `$${Math.round(n)}`
}
