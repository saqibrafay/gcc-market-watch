const USER_AGENT = "gcc-market-watch/0.1 (+open-source market dashboard)";

export type FetchOptions = {
  retries?: number;
  timeoutMs?: number;
  headers?: Record<string, string>;
  /** When set, the request is a POST with this value as a JSON body. */
  json?: unknown;
};

/** Fetch JSON with a timeout and exponential-backoff retries. */
export async function fetchJson<T = unknown>(url: string, opts: FetchOptions = {}): Promise<T> {
  const { retries = 2, timeoutMs = 10_000, headers = {}, json } = opts;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: json === undefined ? "GET" : "POST",
        body: json === undefined ? undefined : JSON.stringify(json),
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
          ...(json === undefined ? {} : { "Content-Type": "application/json" }),
          ...headers,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) await sleep(500 * 2 ** attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run tasks with a small concurrency limit so we stay polite to sources. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await fn(items[i] as T) };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
