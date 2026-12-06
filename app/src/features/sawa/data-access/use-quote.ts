import { useQuery } from '@tanstack/react-query'

/** Shape returned by the proxy's GET /api/quote. */
export interface SawaQuote {
  attribution: string
  dex: null | {
    getAmountViaDex: number
    impactPct: number
    lossFiat: number
    lossUsd: number
    method: string
    pool: { address: string; dex: string | null; name: string; reserveUsd: number }
  }
  fetchedAt: string
  fiat: { code: string; giveValue: number; perUsd: number }
  get: { address: string; image: string | null; name: string; priceUsd: number; symbol: string }
  getAmountAtMid: number
  give: { address: string; image: string | null; name: string; priceUsd: number; symbol: string }
  giveAmount: number
  giveValueUsd: number
  mid: number
}

/** Not a secret: just where the proxy lives. The CoinGecko key stays on the proxy. */
export const PROXY_URL = process.env.EXPO_PUBLIC_SAWA_PROXY_URL ?? 'http://10.0.2.2:8787'

export async function fetchQuote(params: {
  fiat: string
  get: string
  give: string
  giveAmount: number
}): Promise<SawaQuote> {
  const qs = new URLSearchParams({
    fiat: params.fiat,
    get: params.get,
    give: params.give,
    giveAmount: String(params.giveAmount),
  })
  const res = await fetch(`${PROXY_URL}/api/quote?${qs}`)
  const body = await res.json()
  if (!res.ok) throw new Error(body?.error ?? `Quote failed (${res.status})`)
  return body as SawaQuote
}

export function useQuote(params: { fiat: string; get: string | null; give: string | null; giveAmount: number }) {
  const enabled = Boolean(params.give && params.get && params.giveAmount > 0 && params.give !== params.get)
  return useQuery({
    enabled,
    queryFn: () => fetchQuote({ ...params, get: params.get!, give: params.give! }),
    queryKey: ['sawa-quote', params.give, params.get, params.giveAmount, params.fiat],
    refetchInterval: 20_000,
    staleTime: 10_000,
  })
}
