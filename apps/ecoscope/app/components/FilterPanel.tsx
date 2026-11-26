import { useId, useState } from "react";

import {
  activeCounts,
  bouwlagenOptions,
  dakTypeLabels,
  dakTypes,
  energieLabels,
  woningTypeLabels,
  woningTypes,
  zonnepanelenOptions,
  type Bounds,
  type Filters,
  type RangeBounds,
  type Zonnepanelen,
} from "~/lib/filters";

import { labelFill } from "./label-style";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const inputClass = `h-11 w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-white px-3.5 text-[15px] font-medium text-ink placeholder:text-muted ${focus}`;

const zonnepanelenLabels: Record<Zonnepanelen, string> = { alle: "Alle", met: "Met", zonder: "Zonder" };

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/** The filters beside the map, in categories that fold open and closed; `ranges` (from the loaded woningen) adds sliders. */
export function FilterPanel({
  filters,
  ranges,
  onChange,
}: {
  filters: Filters;
  ranges: RangeBounds | null;
  onChange: (next: Filters) => void;
}) {
  const active = activeCounts(filters);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  return (
    <div className="flex flex-col">
      <Category title="Woning" active={active.woning} defaultOpen>
        <Group legend="Woningtype">
          <Chips
            options={woningTypes}
            label={(type) => woningTypeLabels[type]}
            chosen={filters.types}
            onToggle={(type) => set({ types: toggle(filters.types, type) })}
          />
        </Group>
        <Range
          legend="Bouwjaar"
          id="bouwjaar"
          maxLength={4}
          bounds={ranges?.bouwjaar}
          van={filters.bouwjaarVan}
          tot={filters.bouwjaarTot}
          onChange={(van, tot) => set({ bouwjaarVan: van, bouwjaarTot: tot })}
        />
        <Range
          legend="Woonoppervlakte (m²)"
          id="oppervlakte"
          maxLength={4}
          bounds={ranges?.oppervlakte}
          van={filters.oppervlakteVan}
          tot={filters.oppervlakteTot}
          onChange={(van, tot) => set({ oppervlakteVan: van, oppervlakteTot: tot })}
        />
      </Category>

      <Category title="Gebouw" active={active.gebouw} defaultOpen>
        <Group legend="Bouwlagen">
          <Chips
            options={bouwlagenOptions}
            label={(option) => option}
            chosen={filters.bouwlagen}
            onToggle={(option) => set({ bouwlagen: toggle(filters.bouwlagen, option) })}
          />
        </Group>
        <Group legend="Daktype">
          <Chips
            options={dakTypes}
            label={(dak) => dakTypeLabels[dak]}
            chosen={filters.daken}
            onToggle={(dak) => set({ daken: toggle(filters.daken, dak) })}
          />
        </Group>
        <Range
          legend="Hoogte (m)"
          id="hoogte"
          maxLength={3}
          bounds={ranges?.hoogte}
          van={filters.hoogteVan}
          tot={filters.hoogteTot}
          onChange={(van, tot) => set({ hoogteVan: van, hoogteTot: tot })}
        />
      </Category>

      <Category title="Energie" active={active.energie} defaultOpen>
        <Group legend="Energielabel">
          {/* A+ … A++++ on their own row above A–G, so the seven common classes keep their width. */}
          <div className="grid grid-cols-28 gap-1">
            {energieLabels.map((label) => {
              const on = filters.labels.includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Label ${label}`}
                  onClick={() => set({ labels: toggle(filters.labels, label) })}
                  className={`h-11 min-w-0 rounded-[10px] border-[1.5px] font-display font-bold transition ${focus} ${
                    label.length > 1 ? "col-span-7 text-sm" : "col-span-4 text-base"
                  } ${
                    on ? labelFill[label] : "border-dashed border-line-strong bg-white text-muted"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={filters.geschat}
              onChange={(event) => set({ geschat: event.target.checked })}
              className={`mt-0.5 size-4 shrink-0 accent-brand ${focus}`}
            />
            <span>
              Ook geschatte labels
              <span className="block text-muted">Zonder geregistreerd label schatten we het label op bouwjaar.</span>
            </span>
          </label>
        </Group>
        <Range
          legend="Label geregistreerd in"
          id="label-jaar"
          maxLength={4}
          bounds={ranges?.labelJaar}
          van={filters.labelJaarVan}
          tot={filters.labelJaarTot}
          onChange={(van, tot) => set({ labelJaarVan: van, labelJaarTot: tot })}
        />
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

/** Toggle buttons, one per option; every option on means no filter. */
function Chips<T extends string>({
  options,
  label,
  chosen,
  onToggle,
}: {
  options: readonly T[];
  label: (option: T) => string;
  chosen: T[];
  onToggle: (option: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const on = chosen.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(option)}
            className={`h-11 min-w-11 rounded-full border-[1.5px] px-3.5 text-[13px] font-medium transition ${focus} ${
              on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-line-strong"
            }`}
          >
            {label(option)}
          </button>
        );
      })}
    </div>
  );
}

/** "Van" and "tot en met" number inputs, with a min/max slider when given `bounds`; empty means no limit. */
function Range({
  legend,
  id,
  maxLength,
  bounds,
  van,
  tot,
  onChange,
}: {
  legend: string;
  id: string;
  maxLength: number;
  bounds?: Bounds | null;
  van: string;
  tot: string;
  onChange: (van: string, tot: string) => void;
}) {
  return (
    <Group legend={legend}>
      {bounds && <DualSlider legend={legend} bounds={bounds} van={van} tot={tot} onChange={onChange} />}
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`${id}-van`}>
          {legend} van
        </label>
        <input
          id={`${id}-van`}
          inputMode="numeric"
          maxLength={maxLength}
          placeholder="Van"
          value={van}
          onChange={(event) => onChange(event.target.value, tot)}
          className={inputClass}
        />
        <span aria-hidden="true" className="text-muted">
          –
        </span>
        <label className="sr-only" htmlFor={`${id}-tot`}>
          {legend} tot en met
        </label>
        <input
          id={`${id}-tot`}
          inputMode="numeric"
          maxLength={maxLength}
          placeholder="Tot en met"
          value={tot}
          onChange={(event) => onChange(van, event.target.value)}
          className={inputClass}
        />
      </div>
    </Group>
  );
}

/** Two thumbs on one track, kept in step with the typed inputs: a thumb at the end clears that limit. */
function DualSlider({
  legend,
  bounds: { min, max, step },
  van,
  tot,
  onChange,
}: {
  legend: string;
  bounds: Bounds;
  van: string;
  tot: string;
  onChange: (van: string, tot: string) => void;
}) {
  const parse = (value: string, fallback: number) => {
    const number = /^\d+$/.test(value.trim()) ? Number(value.trim()) : fallback;
    return Math.min(max, Math.max(min, number));
  };
  const low = parse(van, min);
  const high = Math.max(low, parse(tot, max));
  const percent = (value: number) => ((value - min) / (max - min)) * 100;
  const thumb = "range-thumb absolute inset-0 m-0 h-full w-full";

  return (
    <div className="relative mb-3 h-6">
      <div className="absolute inset-x-[11px] top-1/2 h-1 -translate-y-1/2 rounded-full bg-line">
        <div
          className="absolute h-full rounded-full bg-brand"
          style={{ left: `${percent(low)}%`, right: `${100 - percent(high)}%` }}
        />
      </div>
      <input
        type="range"
        aria-label={`${legend} van`}
        min={min}
        max={max}
        step={step}
        value={low}
        onChange={(event) => {
          const value = Math.min(Number(event.target.value), high);
          onChange(value <= min ? "" : String(value), tot);
        }}
        // Both thumbs at the top end: the "van" thumb lies on top, so it can still be dragged back.
        className={`${thumb} ${low >= max - step ? "z-20" : "z-10"}`}
      />
      <input
        type="range"
        aria-label={`${legend} tot en met`}
        min={min}
        max={max}
        step={step}
        value={high}
        onChange={(event) => {
          const value = Math.max(Number(event.target.value), low);
          onChange(van, value >= max ? "" : String(value));
        }}
        className={`${thumb} z-10`}
      />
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
