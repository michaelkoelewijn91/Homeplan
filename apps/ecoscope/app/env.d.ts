// Optional, local development only (`.dev.vars`): `AUTH_DISABLED=1` skips the login (`~/lib/auth.server`).
declare namespace Cloudflare {
  interface Env {
    AUTH_DISABLED?: string;
  }
}
