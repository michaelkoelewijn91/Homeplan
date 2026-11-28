import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import type { ViewUser } from "./lib/auth";
import { authMiddleware, userContext } from "./lib/auth.server";
import { themeCss, useTenant } from "./tenants/context";
import { resolveTenant } from "./tenants/resolve.server";

/** The auth guard: every route below root needs a login of this gemeente, except the login routes. */
export const middleware: Route.MiddlewareFunction[] = [authMiddleware];

export function loader({ request, context }: Route.LoaderArgs) {
  const user = context.get(userContext);
  return { tenant: resolveTenant(request), user: user ? ({ name: user.name, email: user.email } satisfies ViewUser) : null };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const tenant = useTenant();
  const stylesheet = tenant.theme.fonts.stylesheet;
  return (
    <html lang="nl">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={tenant.theme.colors.surface} />
        <link rel="icon" href={tenant.brand.favicon} />
        {stylesheet && <link rel="stylesheet" href={stylesheet} />}
        <style dangerouslySetInnerHTML={{ __html: themeCss(tenant) }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oeps!";
  let details = "Er ging iets mis.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Fout";
    details = error.status === 404 ? "Pagina niet gevonden." : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="container mx-auto p-4 pt-16">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full overflow-x-auto p-4">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
