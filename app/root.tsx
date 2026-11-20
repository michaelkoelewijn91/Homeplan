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
import { themeCss, useTenant } from "./tenants/context";
import { resolveTenant } from "./tenants/resolve.server";

export function loader({ request }: Route.LoaderArgs) {
  return {
    tenant: resolveTenant(request),
    // The static Artifact export has no server, so the /api/address resource route is not there.
    addressLookup: process.env.STATIC_EXPORT !== "1",
  };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const tenant = useTenant();
  const stylesheet = tenant.theme.fonts.stylesheet;
  return (
    <html lang={tenant.lang}>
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
  let message = "Oeps!";
  let details = "Er ging iets onverwachts mis.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "Deze pagina bestaat niet."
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
