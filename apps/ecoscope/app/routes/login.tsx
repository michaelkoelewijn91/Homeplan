import { Form, redirect, useNavigation, useSearchParams } from "react-router";

import { loginError, safeRedirect } from "~/lib/auth";
import { isLoggedIn, startLogin } from "~/lib/auth.server";
import { nl, useTenant } from "~/tenants/context";
import type { Route } from "./+types/login";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export function meta() {
  return [{ title: "Inloggen | Ecoscope" }];
}

/** Already logged in for this gemeente: straight on to the Ecoscope. */
export async function loader({ request }: Route.LoaderArgs) {
  if (await isLoggedIn(request)) throw redirect(safeRedirect(new URL(request.url).searchParams.get("redirectTo")));
  return null;
}

/** "Inloggen" → Auth0's login page of this gemeente's application. */
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const redirectTo = form.get("redirectTo");
  return startLogin(request, typeof redirectTo === "string" ? redirectTo : null);
}

/** The login page, in the gemeente's huisstijl. No registration: accounts are made by the beheerder. */
export default function Login() {
  const { brand } = useTenant();
  const [params] = useSearchParams();
  const error = loginError(params.get("error"));
  const busy = useNavigation().state !== "idle";

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-12 font-sans text-ink">
      <div className="w-full max-w-[420px] rounded-2xl border border-line-soft bg-white px-8 py-10 shadow-[0_1px_3px_var(--color-shadow-soft)]">
        <div className="flex items-center gap-3">
          {brand.logo && <img src={brand.logo.src} alt={nl(brand.logo.alt)} style={{ height: brand.logo.height }} />}
          {brand.showName && <span className="font-display text-[19px] leading-tight font-semibold tracking-[-0.02em]">{nl(brand.name)}</span>}
        </div>
        <h1 className="mt-8 font-display text-2xl font-semibold tracking-[-0.02em]">Inloggen</h1>
        <p className="mt-2 text-[15px] text-muted-strong">Log in met het account dat je van je gemeente hebt gekregen.</p>

        <div aria-live="polite">
          {error && (
            <p role="alert" className="mt-6 rounded-lg border border-notice-line bg-notice px-4 py-3 text-sm text-notice-ink">
              {error}
            </p>
          )}
        </div>

        <Form method="post" reloadDocument className="mt-8">
          <input type="hidden" name="redirectTo" value={params.get("redirectTo") ?? "/"} />
          <button
            type="submit"
            disabled={busy}
            className={`flex h-12 w-full items-center justify-center rounded-full bg-brand px-6 text-[15px] font-semibold text-brand-contrast hover:opacity-90 disabled:opacity-60 ${focus}`}
          >
            {busy ? "Even geduld…" : "Inloggen"}
          </button>
        </Form>

        <p className="mt-6 text-[13px] text-muted">Nog geen account? Vraag er een aan bij de beheerder van de Ecoscope van je gemeente.</p>
      </div>
    </main>
  );
}
