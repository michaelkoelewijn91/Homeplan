import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { useLocale, useT } from "./i18n/context";
import { resolveLocale } from "./i18n/resolve.server";
import { themeCss, useTenant } from "./tenants/context";
import { resolveTenant } from "./tenants/resolve.server";

export function loader({ request, params }: Route.LoaderArgs) {
  const tenant = resolveTenant(request);
  const staticExport = process.env.STATIC_EXPORT === "1";
  return {
    tenant,
    locale: resolveLocale(request, params.lang, tenant),
    // The static Artifact export has no server, so the /api/address resource route is not there.
    addressLookup: !staticExport,
    // A static export is one page in one language, so there is nothing to switch to.
    localeSwitch: !staticExport && tenant.locales.length > 1,
  };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const tenant = useTenant();
  const locale = useLocale();
  const stylesheet = tenant.theme.fonts.stylesheet;
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={tenant.theme.colors.surface} />
        <link rel="icon" href={tenant.brand.favicon} />
        {stylesheet?.startsWith("https://fonts.googleapis.com") && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          </>
        )}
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
  const t = useT();
  let message = t.errorPage.title;
  let details = t.errorPage.unexpected;
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : t.errorPage.error;
    details =
      error.status === 404
        ? t.errorPage.notFound
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
