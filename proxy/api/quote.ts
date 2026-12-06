import { UpstreamError } from '../lib/coingecko.js'
import { buildQuote } from '../lib/quote.js'

export async function GET(request: Request): Promise<Response> {
  try {
    const quote = await buildQuote(new URL(request.url).searchParams)
    return Response.json(quote, { headers: { 'cache-control': 'no-store' } })
  } catch (error) {
    const status = error instanceof UpstreamError ? error.status : 500
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Response.json({ error: message }, { status: status >= 500 ? 502 : status })
  }
}
