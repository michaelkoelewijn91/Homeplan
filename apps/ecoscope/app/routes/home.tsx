import { useState } from "react";

import { AddressCheck } from "~/components/AddressCheck";
import { FilterPanel } from "~/components/FilterPanel";
import { WijkMap, type PandenCount, type SelectedPand } from "~/components/WijkMap";
import { labelFill } from "~/components/label-style";
import type { AddressResult } from "~/lib/address-lookup";
import { energieLabels } from "~/lib/energielabel";
import { dakTypeLabels, defaultFilters, woningTypeLabels } from "~/lib/filters";
import { nl, useTenant } from "~/tenants/context";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const number = new Intl.NumberFormat("nl-NL");
const decimal = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 });

export default function Home() {
  const { brand, copy, meta } = useTenant();
  const [found, setFound] = useState<Extract<AddressResult, { status: "found" }> | null>(null);
  const [filters, setFilters] = useState(defaultFilters);
  const [count, setCount] = useState<PandenCount | null>(null);
  // The clicked woning. Its full details come in a later feature.
  const [selected, setSelected] = useState<SelectedPand | null>(null);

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

        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-2">
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">Filters</h2>
            {count && (
              <span className="truncate text-[13px] text-muted" aria-live="polite">
                {number.format(count.shown)} van {number.format(count.loaded)} woningen
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFilters(defaultFilters)}
            className={`h-11 shrink-0 px-1 text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink ${focus}`}
          >
            Wis alles
          </button>
        </div>
        <FilterPanel filters={filters} onChange={setFilters} />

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
        {selected && <WoningCard pand={selected} onClose={() => setSelected(null)} />}
      </main>
    </div>
  );
}

function WoningCard({ pand, onClose }: { pand: SelectedPand; onClose: () => void }) {
  return (
    <section
      aria-label="Gekozen woning"
      className="absolute bottom-8 left-5 z-10 flex w-[300px] max-w-[calc(100%-40px)] flex-col gap-3.5 rounded-[20px] border border-line-soft bg-white p-5 shadow-[0_16px_40px_-16px_var(--color-shadow)]"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl leading-tight font-semibold tracking-[-0.02em]">{pand.type === "appartement" ? "Appartementengebouw" : woningTypeLabels[pand.type]}</h2>
        <button
          type="button"
          aria-label="Sluiten"
          onClick={onClose}
          className={`-mt-2.5 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink ${focus}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <Fact label="Bouwjaar" value={pand.bouwjaar ?? "Onbekend"} />
        <Fact label="Woningen" value={pand.woningen} />
        <Fact
          label={pand.woningen > 1 ? "Gem. oppervlakte" : "Oppervlakte"}
          value={pand.oppervlakte ? `${number.format(pand.oppervlakte)} m²` : "Onbekend"}
        />
        <Fact label="Bouwlagen" value={pand.bouwlagen ?? "Onbekend"} />
        <Fact label="Daktype" value={pand.dak ? dakTypeLabels[pand.dak] : "Onbekend"} />
        <Fact label="Hoogte" value={pand.hoogte ? `${decimal.format(pand.hoogte)} m` : "Onbekend"} />
        <LabelFact pand={pand} />
      </dl>
    </section>
  );
}

/** The energielabel: registered (with the spread over the woningen of an apartment building) or estimated. */
function LabelFact({ pand }: { pand: SelectedPand }) {
  const registered = energieLabels.filter((label) => pand.labels[label]);
  const total = registered.reduce((sum, label) => sum + pand.labels[label]!, 0);
  const note = pand.labelGeschat
    ? "Geschat op bouwjaar"
    : !pand.label
      ? null
      : pand.woningen > 1
        ? `${total} van ${pand.woningen} woningen geregistreerd${pand.labelJaar ? `, laatst in ${pand.labelJaar}` : ""}`
        : `Geregistreerd${pand.labelJaar ? ` in ${pand.labelJaar}` : ""} (EP-Online)`;
  return (
    <div className="col-span-2 flex flex-col gap-1.5 rounded-2xl bg-surface px-3.5 py-3">
      <dt className="text-[13px] text-muted-strong">Energielabel</dt>
      <dd className="flex flex-col gap-1.5">
        {pand.label ? (
          <span className="flex flex-wrap items-center gap-1.5">
            {(registered.length ? registered : [pand.label]).map((label) => (
              <span
                key={label}
                className={`flex h-8 items-center rounded-[8px] border-[1.5px] px-2.5 font-display text-base font-bold ${labelFill[label]} ${
                  pand.labelGeschat ? "border-dashed opacity-70" : ""
                }`}
              >
                {label}
                {registered.length > 1 && <span className="ml-1 text-xs font-semibold">×{pand.labels[label]}</span>}
              </span>
            ))}
          </span>
        ) : (
          <span className="font-display text-xl font-semibold tracking-[-0.02em]">Onbekend</span>
        )}
        {note && <span className="text-[13px] text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl bg-surface px-3.5 py-3">
      <dt className="text-[13px] text-muted-strong">{label}</dt>
      <dd className="font-display text-xl font-semibold tracking-[-0.02em]">{value}</dd>
    </div>
  );
}
