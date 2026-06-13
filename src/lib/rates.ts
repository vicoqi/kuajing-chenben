import type { FallbackRates } from "../types";

export interface RatesResult {
  rates: FallbackRates;
  isLive: boolean;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour for success
const FAILED_CACHE_TTL_MS = 5 * 60 * 1000; // 5 min for failures

let cache: FallbackRates | null = null;
let isLiveFlag = false;
let cacheTimestamp = 0;
let cacheIsFailed = false;

export async function fetchRates(fallbackRates: FallbackRates): Promise<RatesResult> {
  const now = Date.now();
  const ttl = cacheIsFailed ? FAILED_CACHE_TTL_MS : CACHE_TTL_MS;
  if (cache && (now - cacheTimestamp) < ttl) {
    return { rates: cache, isLive: isLiveFlag };
  }

  const apiKey = process.env.EXCHANGE_RATE_API_KEY || "DEMO_KEY";
  const url = `https://v6.exchangerate-api.com/v6/${apiKey}/latest/EUR`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`API response ${response.status}`);
    const data = await response.json();
    if (data.result !== "success") throw new Error(`API error: ${data.result}`);
    cache = data.conversion_rates;
    isLiveFlag = true;
    cacheIsFailed = false;
    cacheTimestamp = Date.now();
    return { rates: cache!, isLive: true };
  } catch {
    console.warn("汇率 API 请求失败，使用 fallback 汇率");
    cache = fallbackRates;
    isLiveFlag = false;
    cacheIsFailed = true;
    cacheTimestamp = Date.now();
    return { rates: cache, isLive: false };
  }
}

export function convert(amount: number, from: string, to: string, rates: FallbackRates): number {
  if (from === to) return amount;
  const fromRate = rates[from] || 1;
  const toRate = rates[to] || 1;
  return (amount / fromRate) * toRate;
}

export function clearCache(): void {
  cache = null;
  isLiveFlag = false;
  cacheIsFailed = false;
  cacheTimestamp = 0;
}
