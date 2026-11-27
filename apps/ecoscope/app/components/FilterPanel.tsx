import { Checkbox, Collapsible, Label, Slider, ToggleGroup } from "radix-ui";
import { useState } from "react";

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
                onChange={(types) => set({ types })}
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
                onChange={(bouwlagen) => set({ bouwlagen })}
              />
            </Group>
          )}
          {daken.length > 0 && (
            <Group legend="Daktype">
              <Chips
                options={daken}
                label={(dak) => dakTypeLabels[dak]}
                chosen={filters.daken}
                onChange={(daken) => set({ daken })}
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
              <ToggleGroup.Root
                type="multiple"
                value={filters.labels}
                onValueChange={(chosen) => set({ labels: labels.filter((label) => chosen.includes(label)) })}
                className="grid grid-cols-28 gap-1"
              >
                {labels.map((label) => (
                  <ToggleGroup.Item
                    key={label}
                    value={label}
                    aria-label={`Label ${label}`}
                    className={`h-11 min-w-0 rounded-[10px] border-[1.5px] font-display font-bold transition ${focus} ${
                      label.length > 1 ? "col-span-7 text-sm" : "col-span-4 text-base"
                    } ${filters.labels.includes(label) ? labelFill[label] : "border-dashed border-line-strong bg-white text-muted"}`}
                  >
                    {label}
                  </ToggleGroup.Item>
                ))}
              </ToggleGroup.Root>
              {geschat && (
                <div className="mt-3 flex items-start gap-2.5 text-[13px] text-ink">
                  <Checkbox.Root
                    id="filter-geschat"
                    checked={filters.geschat}
                    onCheckedChange={(checked) => set({ geschat: checked === true })}
                    aria-describedby="filter-geschat-uitleg"
                    className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] border-line-strong bg-white text-brand-contrast data-[state=checked]:border-brand data-[state=checked]:bg-brand ${focus}`}
                  >
                    <Checkbox.Indicator>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12.5 10 17.5 19 7" />
                      </svg>
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <div>
                    <Label.Root htmlFor="filter-geschat" className="cursor-pointer">
                      Ook geschatte labels
                    </Label.Root>
                    <span id="filter-geschat-uitleg" className="block text-muted">
                      Zonder geregistreerd label schatten we het label op bouwjaar.
                    </span>
                  </div>
                </div>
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
  onChange,
}: {
  options: readonly T[];
  label: (option: T) => string;
  chosen: T[];
  onChange: (chosen: T[]) => void;
}) {
  return (
    <ToggleGroup.Root
      type="multiple"
      value={chosen}
      // In the order of the options, not of the clicks.
      onValueChange={(values) => onChange(options.filter((option) => values.includes(option)))}
      className="flex flex-wrap gap-1.5"
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option}
          value={option}
          className={`h-11 min-w-11 rounded-full border-[1.5px] border-line bg-white px-3.5 text-[13px] font-medium text-ink transition hover:border-line-strong data-[state=on]:border-ink data-[state=on]:bg-ink data-[state=on]:text-white ${focus}`}
        >
          {label(option)}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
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
  const thumb = `block size-[22px] cursor-grab rounded-full border-2 border-brand bg-white shadow-[0_1px_3px_var(--color-shadow-soft)] active:cursor-grabbing ${focus}`;

  return (
    <Slider.Root
      min={min}
      max={max}
      step={step}
      value={[low, high]}
      // Only the moved thumb changes its limit, so what is typed in the other one stays; a thumb at the end clears it.
      onValueChange={([from, to]) =>
        onChange(from === low ? van : from <= min ? "" : String(from), to === high ? tot : to >= max ? "" : String(to))
      }
      className="relative mt-3 flex h-6 w-full touch-none items-center select-none"
    >
      <Slider.Track className="relative h-1 grow rounded-full bg-line">
        <Slider.Range className="absolute h-full rounded-full bg-brand" />
      </Slider.Track>
      <Slider.Thumb aria-label={`${legend} van`} className={thumb} />
      <Slider.Thumb aria-label={`${legend} tot en met`} className={thumb} />
    </Slider.Root>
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
  return (
    <Collapsible.Root defaultOpen={defaultOpen} asChild>
      <section className="border-b border-line-soft">
        <Collapsible.Trigger
          className={`group flex h-14 w-full items-center gap-2.5 px-6 text-left text-ink hover:bg-surface ${focus} focus-visible:-outline-offset-2`}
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
            className="shrink-0 text-muted transition-transform group-data-[state=open]:rotate-180"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </Collapsible.Trigger>
        <Collapsible.Content className="flex flex-col gap-[18px] px-6 pb-5">{children}</Collapsible.Content>
      </section>
    </Collapsible.Root>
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
