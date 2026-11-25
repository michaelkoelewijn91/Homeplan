import { useId, useState } from "react";

import {
  activeCounts,
  energieLabels,
  woningTypeLabels,
  woningTypes,
  zonnepanelenOptions,
  type EnergieLabel,
  type Filters,
  type Zonnepanelen,
} from "~/lib/filters";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const inputClass = `h-11 w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-white px-3.5 text-[15px] font-medium text-ink placeholder:text-muted ${focus}`;

/** Filled swatch per label; full class names so Tailwind sees them. */
const labelOn: Record<EnergieLabel, string> = {
  A: "border-label-a bg-label-a text-white",
  B: "border-label-b bg-label-b text-ink",
  C: "border-label-c bg-label-c text-ink",
  D: "border-label-d bg-label-d text-ink",
  E: "border-label-e bg-label-e text-ink",
  F: "border-label-f bg-label-f text-ink",
  G: "border-label-g bg-label-g text-white",
};
const zonnepanelenLabels: Record<Zonnepanelen, string> = { alle: "Alle", met: "Met", zonder: "Zonder" };

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/** The filters beside the map, in categories that fold open and closed. */
export function FilterPanel({ filters, onChange }: { filters: Filters; onChange: (next: Filters) => void }) {
  const active = activeCounts(filters);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  return (
    <div className="flex flex-col">
      <Category title="Woning" active={active.woning} defaultOpen>
        <Group legend="Woningtype">
          <div className="flex flex-wrap gap-1.5">
            {woningTypes.map((type) => {
              const on = filters.types.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ types: toggle(filters.types, type) })}
                  className={`h-11 rounded-full border-[1.5px] px-3.5 text-[13px] font-medium transition ${focus} ${
                    on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-line-strong"
                  }`}
                >
                  {woningTypeLabels[type]}
                </button>
              );
            })}
          </div>
        </Group>
        <Group legend="Bouwjaar">
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="bouwjaar-van">
              Bouwjaar van
            </label>
            <input
              id="bouwjaar-van"
              inputMode="numeric"
              maxLength={4}
              placeholder="Van"
              value={filters.bouwjaarVan}
              onChange={(event) => set({ bouwjaarVan: event.target.value })}
              className={inputClass}
            />
            <span aria-hidden="true" className="text-muted">
              –
            </span>
            <label className="sr-only" htmlFor="bouwjaar-tot">
              Bouwjaar tot en met
            </label>
            <input
              id="bouwjaar-tot"
              inputMode="numeric"
              maxLength={4}
              placeholder="Tot en met"
              value={filters.bouwjaarTot}
              onChange={(event) => set({ bouwjaarTot: event.target.value })}
              className={inputClass}
            />
          </div>
        </Group>
      </Category>

      <Category title="Energie" active={active.energie} defaultOpen>
        <Group legend="Energielabel">
          <div className="grid grid-cols-7 gap-1">
            {energieLabels.map((label) => {
              const on = filters.labels.includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Label ${label}`}
                  onClick={() => set({ labels: toggle(filters.labels, label) })}
                  className={`h-11 min-w-0 rounded-[10px] border-[1.5px] font-display text-base font-bold transition ${focus} ${
                    on ? labelOn[label] : "border-dashed border-line-strong bg-white text-muted"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </Group>
        <Group legend="Zonnepanelen">
          <div className="grid grid-cols-3 gap-0.5 rounded-full bg-surface-strong p-[3px]">
            {zonnepanelenOptions.map((option) => {
              const on = filters.zonnepanelen === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ zonnepanelen: option })}
                  className={`h-11 rounded-full text-[13px] font-medium transition ${focus} ${
                    on ? "bg-white text-ink shadow-[0_1px_3px_var(--color-shadow-soft)]" : "text-muted-strong hover:text-ink"
                  }`}
                >
                  {zonnepanelenLabels[option]}
                </button>
              );
            })}
          </div>
        </Group>
      </Category>
    </div>
  );
}

function Category({
  title,
  active,
  defaultOpen = false,
  children,
}: {
  title: string;
  active: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="border-b border-line-soft">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`flex h-14 w-full items-center gap-2.5 px-6 text-left text-ink hover:bg-surface ${focus} focus-visible:-outline-offset-2`}
      >
        <span className="flex-1 text-[15px] font-semibold">{title}</span>
        {active > 0 && (
          <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-brand px-[7px] text-xs font-semibold text-brand-contrast">
            <span className="sr-only">Actieve filters: </span>
            {active}
          </span>
        )}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={id} hidden={!open} className="flex flex-col gap-[18px] px-6 pb-5">
        {children}
      </div>
    </section>
  );
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2 p-0 text-[13px] font-semibold text-muted-strong">{legend}</legend>
      {children}
    </fieldset>
  );
}
