// Stand-in for `cloudflare:workers` in vitest: tests set the bindings they need on `env`.
export const env: Record<string, unknown> = {};
