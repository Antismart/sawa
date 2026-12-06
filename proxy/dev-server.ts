/**
 * Run the proxy locally: `npm run dev` → http://localhost:8787
 * The Android emulator reaches it at http://10.0.2.2:8787.
 * In production the files in api/ deploy as Vercel Functions unchanged.
 */
import { createServer } from 'node:http'

import { GET as health } from './api/health.js'
import { GET as quote } from './api/quote.js'

const routes: Record<string, (req: Request) => Response | Promise<Response>> = {
  '/api/health': health,
  '/api/quote': quote,
}
const PORT = Number(process.env.PORT ?? 8787)

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
  const handler = req.method === 'GET' ? routes[url.pathname] : undefined
  const response = handler ? await handler(new Request(url)) : Response.json({ error: 'Not found' }, { status: 404 })
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(await response.text())
  console.log(`${req.method} ${url.pathname}${url.search} → ${response.status}`)
}).listen(PORT, () => console.log(`Sawa proxy on http://localhost:${PORT}`))
