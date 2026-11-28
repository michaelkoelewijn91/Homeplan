const timeoutMs = 8000;

/** GET a JSON answer. Throws on a non-2xx answer or after `timeout` ms. */
export async function getJson<T>(
  url: string,
  params: Record<string, string> = {},
  { timeout = timeoutMs, accept = "application/json" }: { timeout?: number; accept?: string } = {},
): Promise<T> {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  const response = await fetch(target, { signal: AbortSignal.timeout(timeout), headers: { Accept: accept } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${target.pathname}`);
  return (await response.json()) as T;
}
