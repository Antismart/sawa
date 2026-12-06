export function GET(): Response {
  return Response.json({ keyConfigured: Boolean(process.env.COINGECKO_API_KEY), ok: true })
}
