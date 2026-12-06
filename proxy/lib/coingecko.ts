/**
 * The only place the CoinGecko key lives. The app never sees it: the APK calls this proxy.
 *
 * Env:
 *   COINGECKO_API_KEY   your key
 *   COINGECKO_PLAN      "pro" (Analyst and other paid plans, default) or "demo"
 *
 * With no key set (local development only) the proxy uses CoinGecko's keyless public API, which
 * has no onchain endpoints: only SOL and USDC can be priced, and there is no DEX comparison.
 */
const PLAN = (process.env.COINGECKO_PLAN ?? "pro").toLowerCase();
const KEYLESS = !process.env.COINGECKO_API_KEY;
const BASE =
  PLAN === "demo" || KEYLESS
    ? "https://api.coingecko.com/api/v3"
    : "https://pro-api.coingecko.com/api/v3";
const HEADER = PLAN === "demo" ? "x-cg-demo-api-key" : "x-cg-pro-api-key";

export const WSOL_MINT = "So11111111111111111111111111111111111111112";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** What keyless mode can price, by CoinGecko coin id. */
const KEYLESS_COINS: Record<
  string,
  { id: string; name: string; symbol: string }
> = {
  [USDC_MINT]: { id: "usd-coin", name: "USD Coin", symbol: "USDC" },
  [WSOL_MINT]: { id: "solana", name: "Solana", symbol: "SOL" },
};
export const ATTRIBUTION = "Data provided by CoinGecko";

const cache = new Map<string, { expires: number; value: unknown }>();
/** Keyless mode allows only a few calls a minute, so it caches longer. */
const TTL_MS = KEYLESS ? 60_000 : 20_000;

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function cg<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const key = process.env.COINGECKO_API_KEY;
  const res = await fetch(`${BASE}${path}`, {
    headers: { accept: "application/json", ...(key ? { [HEADER]: key } : {}) },
  });
  // Rate limited: serve the last price if it is under five minutes old rather than fail the quote.
  if (res.status === 429 && hit && Date.now() - hit.expires < 5 * 60_000)
    return hit.value as T;
  if (!res.ok)
    throw new UpstreamError(
      `CoinGecko ${res.status} on ${path.split("?")[0]}`,
      res.status,
    );
  const value = (await res.json()) as T;
  cache.set(path, { expires: Date.now() + TTL_MS, value });
  return value;
}

export interface TokenInfo {
  address: string;
  decimals: number | null;
  image: string | null;
  name: string;
  priceUsd: number;
  symbol: string;
}

/** Onchain token data (GeckoTerminal) for a Solana mint: name, symbol, image and USD price. */
export async function getToken(mint: string): Promise<TokenInfo> {
  if (KEYLESS) {
    const coin = KEYLESS_COINS[mint];
    if (!coin)
      throw new UpstreamError(
        "Set COINGECKO_API_KEY on the proxy to price this token",
        503,
      );
    const res = await cg<Record<string, { usd?: number }>>(
      `/simple/price?ids=${coin.id}&vs_currencies=usd`,
    );
    const priceUsd = res[coin.id]?.usd;
    if (!priceUsd) throw new UpstreamError(`No price for ${coin.symbol}`, 502);
    return {
      address: mint,
      decimals: null,
      image: null,
      name: coin.name,
      priceUsd,
      symbol: coin.symbol,
    };
  }
  const res = await cg<{
    data: {
      attributes: {
        address: string;
        decimals: number | null;
        image_url: string | null;
        name: string;
        price_usd: string | null;
        symbol: string;
      };
    };
  }>(`/onchain/networks/solana/tokens/${mint}`);
  const a = res.data.attributes;
  if (!a.price_usd)
    throw new UpstreamError(`No onchain price for ${mint}`, 404);
  return {
    address: a.address,
    decimals: a.decimals,
    image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
    name: a.name,
    priceUsd: Number(a.price_usd),
    symbol: a.symbol,
  };
}

export interface PoolInfo {
  address: string;
  dex: string | null;
  name: string;
  reserveUsd: number;
}

const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
/** Tokens with deep, real liquidity. A pool only counts if its other side is one of these. */
const TRUSTED_COUNTER_MINTS = new Set([WSOL_MINT, USDC_MINT, USDT_MINT]);

type PoolResponse = {
  data: Array<{
    attributes: {
      address: string;
      name: string;
      reserve_in_usd: string | null;
    };
    relationships?: {
      base_token?: { data?: { id?: string } };
      dex?: { data?: { id?: string } };
      quote_token?: { data?: { id?: string } };
    };
  }>;
};

/** "solana_<mint>" → "<mint>" */
const mintOf = (id: string | undefined) => (id ?? "").replace(/^solana_/, "");

/**
 * The deepest pool a sale of `mint` would really go through, used to estimate what a DEX gives
 * for a trade of this size. Only pools that pair `mint` with SOL, USDC, USDT or the token being
 * bought count: CoinGecko lists pools of throwaway tokens against SOL whose reported reserves run
 * to billions of dollars, and picking one of those would make any trade look slippage-free.
 */
export async function getDeepestPool(
  mint: string,
  getMint?: string,
): Promise<PoolInfo | null> {
  if (KEYLESS) return null;
  const res = await cg<PoolResponse>(
    `/onchain/networks/solana/tokens/${mint}/pools?page=1`,
  );
  const pools = res.data
    .map((p) => {
      const base = mintOf(p.relationships?.base_token?.data?.id);
      const quote = mintOf(p.relationships?.quote_token?.data?.id);
      return {
        address: p.attributes.address,
        counter: base === mint ? quote : base,
        dex: p.relationships?.dex?.data?.id ?? null,
        name: p.attributes.name,
        reserveUsd: Number(p.attributes.reserve_in_usd ?? 0),
      };
    })
    .filter((p) => p.reserveUsd > 0 && p.counter !== mint)
    .filter(
      (p) => TRUSTED_COUNTER_MINTS.has(p.counter) || p.counter === getMint,
    )
    .sort((a, b) => b.reserveUsd - a.reserveUsd);
  const best = pools[0];
  return best
    ? {
        address: best.address,
        dex: best.dex,
        name: best.name,
        reserveUsd: best.reserveUsd,
      }
    : null;
}

/** How many units of `fiat` one US dollar buys, via USDC on CoinGecko simple price. */
export async function getFiatPerUsd(fiat: string): Promise<number> {
  if (fiat === "usd") return 1;
  const res = await cg<Record<string, Record<string, number>>>(
    `/simple/price?ids=usd-coin&vs_currencies=${fiat},usd`,
  );
  const inFiat = res["usd-coin"]?.[fiat];
  const inUsd = res["usd-coin"]?.usd;
  if (!inFiat || !inUsd)
    throw new UpstreamError(`Currency not supported: ${fiat}`, 400);
  return inFiat / inUsd;
}
