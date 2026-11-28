import { useCallback, useEffect, useMemo, useState } from "react";
import { Form, NavLink, Outlet, useFetcher, useLocation, useOutletContext } from "react-router";

import { AddressCheck } from "~/components/AddressCheck";
import { FilterPanel } from "~/components/FilterPanel";
import type { SelectedPand } from "~/components/WijkMap";
import type { AddressResult } from "~/lib/address-lookup";
import { buurtPath, type BuurtResult, type BuurtState } from "~/lib/buurt";
import { availableFilters, defaultFilters, matches, type Filters } from "~/lib/filters";
import type { Pand } from "~/lib/panden";
import { usePanden, type PandenState } from "~/lib/use-panden";
import { nl, useTenant, useUser } from "~/tenants/context";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const number = new Intl.NumberFormat("nl-NL");

export type Found = Extract<AddressResult, { status: "found" }>;

/** What the layout shares with its views (Kaart, Overzicht): the search, its woningen and the filters. */
export type EcoscopeContext = {
  found: Found | null;
  panden: PandenState;
  /** The loaded woningen that pass the filters; null until loaded. */
  shown: Pand[] | null;
  filters: Filters;
  /** CBS key figures of the buurt of the search (for the overzicht). */
  buurt: BuurtState;
  selected: SelectedPand | null;
  setSelected: (pand: SelectedPand | null) => void;
};

export const useEcoscope = () => useOutletContext<EcoscopeContext>();

/**
 * Search and filters on the left, a view of the found woningen on the right: the map (`/`) or the overzicht
 * (`/overzicht`). Both share the search and its woningen, so switching keeps them and loads nothing again.
 */
export default function Layout() {
  const { brand, copy, slug } = useTenant();
  const { search } = useLocation();
  const user = useUser();
  const [found, setFound] = useState<Found | null>(null);
  const [filters, setFilters] = useState(defaultFilters);
  // The clicked woning, shown in the panel on the map.
  const [selected, setSelected] = useState<SelectedPand | null>(null);
  // The left column (search and filters) folds away to give the view the full width.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const panden = usePanden(found, slug);
  const loaded = panden?.status === "ok" ? panden.panden : null;
  const available = useMemo(() => (loaded ? availableFilters(loaded) : null), [loaded]);
  const shown = useMemo(() => loaded?.filter((pand) => matches(pand, filters)) ?? null, [loaded, filters]);
  const select = useCallback((pand: SelectedPand | null) => setSelected(pand), []);
  // Loaded here, once per search, so it is there whenever the overzicht opens.
  const buurtFetcher = useFetcher<BuurtResult>();
  const { load } = buurtFetcher;
  useEffect(() => {
    if (found) void load(buurtPath(found.point, slug));
  }, [found, load, slug]);
  const buurt = found && buurtFetcher.state === "idle" ? (buurtFetcher.data ?? null) : null;
  const context: EcoscopeContext = { found, panden, shown, filters, buurt, selected, setSelected: select };

  return (
    <div className="flex min-h-screen flex-wrap font-sans text-ink">
      <aside
        id="zijbalk"
        hidden={!sidebarOpen}
        className="flex w-full flex-col border-line-soft bg-white lg:sticky lg:top-0 lg:h-screen lg:w-[400px] lg:overflow-y-auto lg:border-r"
      >
        <header className="flex items-center gap-3 border-b border-line-soft px-6 py-5">
          {brand.logo && <img src={brand.logo.src} alt={nl(brand.logo.alt)} style={{ height: brand.logo.height }} />}
          {brand.showName && (
            <span className="font-display text-[19px] leading-tight font-semibold tracking-[-0.02em] text-ink">{nl(brand.name)}</span>
          )}
        </header>

        <div className="border-b border-line-soft px-6 py-5">
          <h1 className="sr-only">{nl(brand.name)}</h1>
          <AddressCheck
            onFound={(result) => {
              setFound(result);
              setSelected(null);
            }}
          />
        </div>

        {/* The filters show once the woningen of an address or postcode are loaded, with only what those hold. */}
        {loaded && available && shown && (
          <>
            <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-2">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">Filters</h2>
                <span className="truncate text-[13px] text-muted" aria-live="polite">
                  {number.format(shown.length)} van {number.format(loaded.length)} woningen
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFilters(defaultFilters)}
                className={`h-11 shrink-0 px-1 text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink ${focus}`}
              >
                Wis alles
              </button>
            </div>
            <FilterPanel filters={filters} available={available} onChange={setFilters} />
          </>
        )}

        {(copy.help || copy.footer.text || copy.footer.links.length > 0) && (
          <footer className="mt-auto flex flex-col gap-3 px-6 pt-8 pb-6 text-[13px] text-muted">
            {copy.help && (
              <a href={copy.help.link.url} className={`font-semibold text-brand underline underline-offset-[3px] ${focus}`}>
                {nl(copy.help.link.label)}
              </a>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {copy.footer.text && <span>{nl(copy.footer.text)}</span>}
              {copy.footer.links.map((link) => (
                <a key={link.url} href={link.url} className={`underline underline-offset-[3px] hover:text-ink ${focus}`}>
                  {nl(link.label)}
                </a>
              ))}
            </div>
          </footer>
        )}
      </aside>

      <main className="relative flex min-w-0 flex-[999_1_560px] flex-col lg:h-screen">
        <nav aria-label="Weergave" className="flex h-16 shrink-0 items-center gap-4 border-b border-line-soft bg-white px-5">
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-controls="zijbalk"
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? "Verberg zoeken en filters" : "Toon zoeken en filters"}
            title={sidebarOpen ? "Verberg zoeken en filters" : "Toon zoeken en filters"}
            className={`flex size-11 shrink-0 items-center justify-center rounded-full text-muted-strong hover:bg-surface hover:text-ink ${focus}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16" />
              <path d={sidebarOpen ? "m15 10-2 2 2 2" : "m13 10 2 2-2 2"} />
            </svg>
          </button>
          <div className="flex rounded-full bg-surface p-1">
            {[
              { to: "/", label: "Kaart" },
              { to: "/overzicht", label: "Overzicht" },
            ].map(({ to, label }) => (
              <NavLink
                key={to}
                to={{ pathname: to, search }}
                end
                className={({ isActive }) =>
                  `flex h-9 items-center rounded-full px-4 text-sm font-semibold ${
                    isActive ? "bg-white text-ink shadow-[0_1px_3px_var(--color-shadow-soft)]" : "text-muted-strong hover:text-ink"
                  } ${focus}`
                }
              >
                {label}
              </NavLink>
            ))}
          </div>
          {found && <span className="truncate text-sm text-muted">{found.address}</span>}
          {user && (
            <Form method="post" action="/logout" reloadDocument className="ml-auto flex shrink-0 items-center gap-3">
              <span className="hidden max-w-[220px] truncate text-sm text-muted sm:inline" title={user.email}>
                {user.name || user.email}
              </span>
              <button
                type="submit"
                className={`h-11 px-1 text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink ${focus}`}
              >
                Uitloggen
              </button>
            </Form>
          )}
        </nav>
        <div className="relative min-h-0 flex-1">
          <Outlet context={context} />
        </div>
      </main>
    </div>
  );
}
