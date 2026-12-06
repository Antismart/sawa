/** Convert a human decimal string ("50000.5") to base units, rejecting more precision than the asset has. */
export function toBaseUnits(value: string, decimals: number): bigint {
  const trimmed = value.trim()
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`Not a valid amount: "${value}"`)
  }
  const [whole, fraction = ''] = trimmed.split('.')
  if (fraction.length > decimals) {
    throw new Error(`Too many decimal places (max ${decimals})`)
  }
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0') || '0')
}

/** Convert base units to a plain decimal string without trailing zeros. */
export function fromBaseUnits(amount: bigint, decimals: number): string {
  const negative = amount < 0n
  const abs = negative ? -amount : amount
  const base = 10n ** BigInt(decimals)
  const whole = abs / base
  const fraction = (abs % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`
}

/** Base units → JS number, for display maths only (never for building transfers). */
export function toNumber(amount: bigint, decimals: number): number {
  return Number(fromBaseUnits(amount, decimals))
}
