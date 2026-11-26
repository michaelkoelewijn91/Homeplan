import { useId, useState } from "react";

import {
  activeCounts,
  dakTypeLabels,
  woningTypeLabels,
  type Available,
  type Bounds,
  type Filters,
} from "~/lib/filters";

import { labelFill } from "./label-style";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const inputClass = `h-11 w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-white px-3.5 text-[15px] font-medium text-ink placeholder:text-muted ${focus}`;

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/**
 * The filters beside the map, in categories that fold open and closed. Only what the loaded woningen hold shows:
 * the options that occur, ranges with two distinct values (as sliders) and categories with anything left.
 */
export function FilterPanel({
  filters,
  available,
  onChange,
}: {
  filters: Filters;
  available: Available;
  onChange: (next: Filters) => void;
}) {
  const active = activeCounts(filters);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const { types, bouwjaar, oppervlakte, bouwlagen, daken, hoogte, labels, labelJaar, geschat } = available;

  return (
    <div className="flex flex-col">
      {(types.length > 0 || bouwjaar || oppervlakte) && (
        <Category title="Woning" active={active.woning} defaultOpen>
          {types.length > 0 && (
            <Group legend="Woningtype">
              <Chips
                options={types}
                label={(type) => woningTypeLabels[type]}
                chosen={filters.types}
                onToggle={(type) => set({ types: toggle(filters.types, type) })}
              />
            </Group>
          )}
          {bouwjaar && (
            <Range
              legend="Bouwjaar"
              id="bouwjaar"
              maxLength={4}
              bounds={bouwjaar}
              van={filters.bouwjaarVan}
              tot={filters.bouwjaarTot}
              onChange={(van, tot) => set({ bouwjaarVan: van, bouwjaarTot: tot })}
            />
          )}
          {oppervlakte && (
            <Range
              legend="Woonoppervlakte (m²)"
              id="oppervlakte"
              maxLength={4}
              bounds={oppervlakte}
              van={filters.oppervlakteVan}
              tot={filters.oppervlakteTot}
              onChange={(van, tot) => set({ oppervlakteVan: van, oppervlakteTot: tot })}
            />
          )}
        </Category>
      )}

      {(bouwlagen.length > 0 || daken.length > 0 || hoogte) && (
        <Category title="Gebouw" active={active.gebouw} defaultOpen>
          {bouwlagen.length > 0 && (
            <Group legend="Bouwlagen">
              <Chips
                options={bouwlagen}
                label={(option) => option}
                chosen={filters.bouwlagen}
                onToggle={(option) => set({ bouwlagen: toggle(filters.bouwlagen, option) })}
              />
            </Group>
          )}
          {daken.length > 0 && (
            <Group legend="Daktype">
              <Chips
                options={daken}
                label={(dak) => dakTypeLabels[dak]}
                chosen={filters.daken}
                onToggle={(dak) => set({ daken: toggle(filters.daken, dak) })}
              />
            </Group>
          )}
          {hoogte && (
            <Range
              legend="Hoogte (m)"
              id="hoogte"
              maxLength={3}
              bounds={hoogte}
              van={filters.hoogteVan}
              tot={filters.hoogteTot}
              onChange={(van, tot) => set({ hoogteVan: van, hoogteTot: tot })}
            />
          )}
        </Category>
      )}

      {(labels.length > 0 || labelJaar) && (
        <Category title="Energie" active={active.energie} defaultOpen>
          {labels.length > 0 && (
            <Group legend="Energielabel">
              {/* A+ … A++++ on their own row above A–G, so the seven common classes keep their width. */}
              <div className="grid grid-cols-28 gap-1">
                {labels.map((label) => {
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
                      } ${on ? labelFill[label] : "border-dashed border-line-strong bg-white text-muted"}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {geschat && (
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
              )}
            </Group>
          )}
          {labelJaar && (
            <Range
              legend="Label geregistreerd in"
              id="label-jaar"
              maxLength={4}
              bounds={labelJaar}
              van={filters.labelJaarVan}
              tot={filters.labelJaarTot}
              onChange={(van, tot) => set({ labelJaarVan: van, labelJaarTot: tot })}
            />
          )}
        </Category>
      )}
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

/**
 * "Van" and "tot en met" number inputs, with a min/max slider below when given `bounds`; empty means no limit.
 * With bounds an empty limit shows the bound itself, and typing the bound clears the limit again.
 */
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
      <div className="flex items-center gap-2">
        <LimitInput
          id={`${id}-van`}
          label={`${legend} van`}
          placeholder="Van"
          maxLength={maxLength}
          bound={bounds?.min}
          value={van}
          onChange={(value) => onChange(value, tot)}
        />
        <span aria-hidden="true" className="text-muted">
          –
        </span>
        <LimitInput
          id={`${id}-tot`}
          label={`${legend} tot en met`}
          placeholder="Tot en met"
          maxLength={maxLength}
          bound={bounds?.max}
          value={tot}
          onChange={(value) => onChange(van, value)}
        />
      </div>
      {bounds && <DualSlider legend={legend} bounds={bounds} van={van} tot={tot} onChange={onChange} />}
    </Group>
  );
}

/** One limit. Without a value it shows `bound`; while focused it shows exactly what is typed, so it can be cleared. */
function LimitInput({
  id,
  label,
  placeholder,
  maxLength,
  bound,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  maxLength: number;
  bound: number | undefined;
  value: string;
  onChange: (value: string) => void;
}) {
  const shown = value || (bound === undefined ? "" : String(bound));
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        maxLength={maxLength}
        placeholder={placeholder}
        value={draft ?? shown}
        onFocus={() => setDraft(shown)}
        onBlur={() => setDraft(null)}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          onChange(bound !== undefined && text.trim() === String(bound) ? "" : text);
        }}
        className={inputClass}
      />
    </>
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
    <div className="relative mt-3 h-6">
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
