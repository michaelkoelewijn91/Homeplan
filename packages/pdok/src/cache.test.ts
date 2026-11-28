import { afterEach, describe, expect, it, vi } from "vitest";

import { createCache } from "./cache";
import { isRateLimited } from "./rate-limit";

afterEach(() => vi.useRealTimers());

describe("createCache", () => {
  it("computes once per key while fresh, and merges concurrent misses", async () => {
    const cache = createCache<number>("test", { ttl: 60 });
    const compute = vi.fn(async () => 1);
    await Promise.all([cache("a", compute), cache("a", compute)]);
    expect(await cache("a", compute)).toBe(1);
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it("computes again after the ttl", async () => {
    vi.useFakeTimers();
    const cache = createCache<number>("test", { ttl: 60 });
    const compute = vi.fn(async () => 1);
    await cache("a", compute);
    vi.advanceTimersByTime(61_000);
    await cache("a", compute);
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("keeps no failure and no value that `keep` rejects", async () => {
    const cache = createCache<number | null>("test", {
      ttl: 60,
      keep: (value) => value !== null,
    });
    await expect(cache("a", () => Promise.reject(new Error("down")))).rejects.toThrow("down");
    expect(await cache("a", async () => 2)).toBe(2);
    const compute = vi.fn(async () => null);
    await cache("b", compute);
    await cache("b", compute);
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("drops the oldest key past the limit", async () => {
    const cache = createCache<string>("test", { ttl: 60, limit: 2 });
    const compute = vi.fn(async () => "x");
    for (const key of ["a", "b", "c", "a"]) await cache(key, compute);
    expect(compute).toHaveBeenCalledTimes(4);
  });
});

describe("isRateLimited", () => {
  const request = (ip?: string) =>
    new Request("https://x.test/api/address", {
      headers: ip ? { "cf-connecting-ip": ip } : {},
    });
  const limiter = (success: boolean) => ({
    limit: vi.fn(async () => ({ success })),
  });

  it("limits by client IP", async () => {
    const blocked = limiter(false);
    expect(await isRateLimited(request("1.2.3.4"), blocked)).toBe(true);
    expect(blocked.limit).toHaveBeenCalledWith({ key: "1.2.3.4" });
    expect(await isRateLimited(request("1.2.3.4"), limiter(true))).toBe(false);
  });

  it("never blocks without binding, IP or a working limiter", async () => {
    expect(await isRateLimited(request("1.2.3.4"), undefined)).toBe(false);
    expect(await isRateLimited(request(), limiter(false))).toBe(false);
    expect(
      await isRateLimited(request("1.2.3.4"), {
        limit: () => Promise.reject(new Error("x")),
      }),
    ).toBe(false);
  });
});
