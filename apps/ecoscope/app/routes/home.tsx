import { useCallback, useState } from "react";

import { AddressCheck } from "~/components/AddressCheck";
import { FilterPanel } from "~/components/FilterPanel";
import { WijkMap, type PandenCount, type SelectedPand } from "~/components/WijkMap";
import { WoningPanel } from "~/components/WoningPanel";
import type { AddressResult } from "~/lib/address-lookup";
import { defaultFilters } from "~/lib/filters";
import { nl, useTenant } from "~/tenants/context";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const number = new Intl.NumberFormat("nl-NL");

export default function Home() {
  const { brand, copy, meta } = useTenant();
  const [found, setFound] = useState<Extract<AddressResult, { status: "found" }> | null>(null);
  const [filters, setFilters] = useState(defaultFilters);
  const [count, setCount] = useState<PandenCount | null>(null);
  // The clicked woning, shown in the panel on the right.
  const [selected, setSelected] = useState<SelectedPand | null>(null);
  const deselect = useCallback(() => setSelected(null), []);

  return (
    <div className="flex min-h-screen flex-wrap font-sans text-ink">
      <title>{nl(meta.title)}</title>
      <meta name="description" content={nl(meta.description)} />

      <aside className="flex w-full flex-col border-line-soft bg-white lg:sticky lg:top-0 lg:h-screen lg:w-[400px] lg:overflow-y-auto lg:border-r">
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
        {count && (
          <>
            <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-2">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">Filters</h2>
                <span className="truncate text-[13px] text-muted" aria-live="polite">
                  {number.format(count.shown)} van {number.format(count.loaded)} woningen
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
            <FilterPanel filters={filters} available={count.available} onChange={setFilters} />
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

      <main className="relative h-[70vh] min-h-[480px] min-w-0 flex-[999_1_560px] lg:h-screen">
        <WijkMap
          found={found}
          filters={filters}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
          onCount={setCount}
        />
        {selected && <WoningPanel pand={selected} onClose={deselect} />}
      </main>
    </div>
  );
}
