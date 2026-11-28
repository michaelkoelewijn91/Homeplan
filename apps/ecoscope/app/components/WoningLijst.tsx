import { Collapsible } from "radix-ui";
import { useMemo } from "react";

import { woningTypeLabels } from "~/lib/filters";
import type { Pand } from "~/lib/panden";

import { labelFill } from "./label-style";
import type { SelectedPand } from "./WijkMap";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const number = new Intl.NumberFormat("nl-NL");
const byAddress = new Intl.Collator("nl-NL", { numeric: true, sensitivity: "base" }).compare;

/** The `data-woning` of a list button, to give it focus back when its woning panel closes. */
export const woningButton = (id: string) => `[data-woning="${CSS.escape(id)}"]`;
/** The toggle of the list, for focus when the list itself is closed or hidden. */
export const lijstToggleId = "woningenlijst-toggle";

const typeOf = (pand: SelectedPand) => (pand.type === "appartement" ? "Appartementengebouw" : woningTypeLabels[pand.type]);

/** "Tussenwoning, bouwjaar 1977, label C (geschat)": what a list button says after the address. */
export function describeWoning(pand: SelectedPand) {
  return [
    pand.woningen > 1 ? `${typeOf(pand)} met ${number.format(pand.woningen)} woningen` : typeOf(pand),
    pand.bouwjaar ? `bouwjaar ${pand.bouwjaar}` : "bouwjaar onbekend",
    pand.label ? `label ${pand.label}${pand.labelGeschat ? " (geschat)" : ""}` : "label onbekend",
  ].join(", ");
}

/** The visible line under the address; the label shows as a chip beside it. */
const shortly = (pand: SelectedPand) =>
  [typeOf(pand), pand.woningen > 1 && `${number.format(pand.woningen)} woningen`, pand.bouwjaar ?? "Bouwjaar onbekend"].filter(Boolean).join(" · ");

/**
 * The woningen on the map (those that pass the filters) as a list of buttons, sorted by address: the way to pick a
 * woning by keyboard or screen reader, as Leaflet's shapes cannot take focus. Folds open from a toggle on the map.
 */
export function WoningLijst({
  panden,
  open,
  onOpenChange,
  selectedId,
  onPick,
}: {
  panden: Pand[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedId: string | null;
  onPick: (pand: SelectedPand) => void;
}) {
  const sorted = useMemo(
    () => [...panden].sort((a, b) => (a.adres && b.adres ? byAddress(a.adres, b.adres) : a.adres ? -1 : b.adres ? 1 : 0)),
    [panden],
  );
  return (
    <Collapsible.Root
      open={open}
      onOpenChange={onOpenChange}
      // Small screens: the woning panel needs the room.
      className={`pointer-events-auto flex min-h-0 w-[min(320px,calc(100vw-40px))] flex-col items-start gap-2 ${selectedId ? "max-lg:hidden" : ""}`}
    >
      <Collapsible.Trigger
        id={lijstToggleId}
        className={`flex h-11 items-center gap-2 rounded-full border border-line-soft bg-white px-[18px] text-sm font-semibold text-ink hover:bg-surface ${focus}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-brand">
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
        {open ? "Verberg woningenlijst" : "Woningenlijst"}
        <span className="text-muted">({number.format(panden.length)})</span>
      </Collapsible.Trigger>
      <Collapsible.Content asChild>
        <section
          aria-labelledby="woningenlijst-titel"
          className="flex min-h-0 w-full flex-col overflow-hidden rounded-[20px] border border-line-soft bg-white shadow-[0_16px_40px_-16px_var(--color-shadow)]"
        >
          <h2 id="woningenlijst-titel" className="border-b border-line-soft px-4 py-3 text-sm font-semibold">
            {number.format(panden.length)} {panden.length === 1 ? "woning" : "woningen"} op de kaart
          </h2>
          {sorted.length ? (
            <ul className="flex min-h-0 flex-col overflow-y-auto p-1.5">
              {sorted.map((pand) => {
                const current = pand.id === selectedId;
                const { geometry: _, ...properties } = pand;
                return (
                  <li key={pand.id}>
                    <button
                      type="button"
                      data-woning={pand.id}
                      aria-label={`${pand.adres ?? "Adres onbekend"}, ${describeWoning(pand)}`}
                      aria-current={current ? "true" : undefined}
                      onClick={() => onPick(properties)}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-surface ${
                        current ? "bg-surface ring-2 ring-brand ring-inset" : ""
                      } ${focus}`}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-semibold">{pand.adres ?? "Adres onbekend"}</span>
                        <span className="truncate text-xs text-muted-strong">{shortly(pand)}</span>
                      </span>
                      {pand.label && (
                        <span
                          aria-hidden="true"
                          className={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded-[6px] border-[1.5px] px-1 text-[11px] font-bold ${labelFill[pand.label]} ${
                            pand.labelGeschat ? "border-dashed opacity-70" : ""
                          }`}
                        >
                          {pand.label}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-muted">Geen woningen met deze filters.</p>
          )}
        </section>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
