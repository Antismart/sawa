import {
  ATTRIBUTION,
  getDeepestPool,
  getFiatPerUsd,
  getToken,
  UpstreamError,
  WSOL_MINT,
} from "./coingecko.js";

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const FIATS = new Set([
  "usd",
  "kes",
  "ngn",
  "php",
  "eur",
  "gbp",
  "inr",
  "zar",
  "ghs",
  "ugx",
  "tzs",
]);

function mintParam(value: string | null, name: string): string {
  if (!value) throw new UpstreamError(`Missing ${name}`, 400);
  if (value === "sol") return WSOL_MINT;
  if (!MINT_RE.test(value)) throw new UpstreamError(`Bad ${name}`, 400);
  return value;
}

/**
 * Constant-product estimate of selling `valueUsd` into a pool holding `reserveUsd` in total
 * (about half on each side). Ignores pool fees and routing, so it is labelled as an estimate.
 */
export function estimateImpact(valueUsd: number, reserveUsd: number) {
  const side = reserveUsd / 2;
  return side > 0 ? valueUsd / (side + valueUsd) : 1;
}

/**
 * GET /api/quote?give=<mint|sol>&giveAmount=<decimal>&get=<mint|sol>&fiat=kes
 *
 * Everything both phones need to agree a trade: the mid rate, what a DEX would give instead,
 * and the value in local currency.
 */
export async function buildQuote(params: URLSearchParams) {
  const give = mintParam(params.get("give"), "give");
  const get = mintParam(params.get("get"), "get");
  const giveAmount = Number(params.get("giveAmount"));
  if (!Number.isFinite(giveAmount) || giveAmount <= 0)
    throw new UpstreamError("Bad giveAmount", 400);
  const fiat = (params.get("fiat") ?? "usd").toLowerCase();
  if (!FIATS.has(fiat))
    throw new UpstreamError(`Currency not supported: ${fiat}`, 400);

  const [giveToken, getToken_, pool, fiatPerUsd] = await Promise.all([
    getToken(give),
    getToken(get),
    getDeepestPool(give, get).catch(() => null),
    getFiatPerUsd(fiat),
  ]);

  const mid = giveToken.priceUsd / getToken_.priceUsd;
  const giveValueUsd = giveAmount * giveToken.priceUsd;
  const getAmountAtMid = giveAmount * mid;

  let dex = null;
  if (pool) {
    const impact = estimateImpact(giveValueUsd, pool.reserveUsd);
    dex = {
      getAmountViaDex: getAmountAtMid * (1 - impact),
      impactPct: impact * 100,
      lossFiat: giveValueUsd * impact * fiatPerUsd,
      lossUsd: giveValueUsd * impact,
      method:
        "constant-product estimate from deepest pool reserve; excludes pool fees",
      pool,
    };
  }

  return {
    attribution: ATTRIBUTION,
    dex,
    fetchedAt: new Date().toISOString(),
    fiat: {
      code: fiat,
      giveValue: giveValueUsd * fiatPerUsd,
      perUsd: fiatPerUsd,
    },
    get: getToken_,
    getAmountAtMid,
    give: giveToken,
    giveAmount,
    giveValueUsd,
    mid,
  };
}
