/**
 * Simple in-memory rate limiter using sliding window.
 * Suitable for single-instance deployments (Vercel serverless, single PM2 process).
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 60 * 1000; // 1 minute window
const DEFAULT_MAX_REQUESTS = 60; // per window

export function rateLimit(
  key: string,
  maxRequests = DEFAULT_MAX_REQUESTS
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  // Prune expired entries
  const cutoff = now - WINDOW_MS;
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldestInWindow = bucket.timestamps[0];
    return {
      allowed: false,
      remaining: 0,
      resetInMs: oldestInWindow + WINDOW_MS - now,
    };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: maxRequests - bucket.timestamps.length,
    resetInMs: WINDOW_MS,
  };
}
