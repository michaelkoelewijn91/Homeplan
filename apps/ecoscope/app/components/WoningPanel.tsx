import { Accordion, Collapsible, Dialog } from "radix-ui";
import { useEffect, useMemo, useRef } from "react";
import { useFetcher } from "react-router";

import { glassTypes, heatingTypes, roofLevels, ventilationTypes, cookingTypes, energyLabels, type EnergyLabel, type ScoreStatus } from "@sustainability/model";

import {
  energieVoor,
  maatregelNamen,
  planModelFor,
  staatNamen,
  type Bouwdelen,
  type Energie,
  type EnergieStand,
} from "~/lib/energie";
import { dakTypeLabels, woningTypeLabels } from "~/lib/filters";
import { pandDetailPath, wozSummary, type PandDetail, type PandDetailResult } from "~/lib/pand-detail";
import { nl, useTenant } from "~/tenants/context";

import { labelFill } from "./label-style";
import type { SelectedPand } from "./WijkMap";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const number = new Intl.NumberFormat("nl-NL");
const decimal = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 });
const coordinate = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 6 });
const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
// UTC, so 2025-01-01 never shifts to 31-12.
const peildatum = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
const formatPeildatum = (date: string) => peildatum.format(new Date(`${date}T00:00:00Z`));

/**
 * The clicked woning, on the right of the map: what the map knows straight away (type, bouwjaar, label…), then the
 * details from `/api/pand` (addresses, BAG ids, ligging, WOZ) in sections, like a cartotheek.
 */
export function WoningPanel({
  pand,
  onClose,
  focusTitle = false,
}: {
  pand: SelectedPand;
  onClose: () => void;
  /** Move focus to the title per woning (picked from the woningenlijst); a map click keeps focus on the map. */
  focusTitle?: boolean;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle, pand.id]);
  const { slug } = useTenant();
  const fetcher = useFetcher<PandDetailResult>({ key: "pand-detail" });
  const { load } = fetcher;
  useEffect(() => {
    void load(pandDetailPath(pand.id, slug));
  }, [load, pand.id, slug]);

  // The answer of an earlier woning stays in the fetcher until the new one is in.
  const result = fetcher.data?.status === "ok" && fetcher.data.pand.id !== pand.id ? undefined : fetcher.data;
  const loading = fetcher.state !== "idle" || !result;
  const detail = result?.status === "ok" ? result.pand : null;
  const energie = useMemo(() => energieVoor(pand, planModelFor(slug)), [pand, slug]);
  const title = pand.type === "appartement" ? "Appartementengebouw" : woningTypeLabels[pand.type];
  // Until the details are in, a single woning shows the address the map already has.
  const heading = detail
    ? detail.adressenTotaal === 1
      ? detail.adressen[0].adres.split(",")[0]
      : title
    : pand.woningen === 1 && pand.adres
      ? pand.adres
      : title;
  const subheading = detail
    ? detail.adressenTotaal === 1
      ? `${title} · ${detail.adressen[0].adres.split(", ")[1] ?? ""}`
      : `${number.format(detail.adressenTotaal)} adressen`
    : null;

  return (
    // A non-modal dialog beside the map: Escape closes it, clicks on the map pick another woning instead.
    <Dialog.Root open modal={false} onOpenChange={(open) => !open && onClose()}>
    <Dialog.Content
      aria-describedby={undefined}
      // Keep focus on the map, so a woning can be picked after another (`focusTitle` handles the list).
      onOpenAutoFocus={(event) => event.preventDefault()}
      onInteractOutside={(event) => event.preventDefault()}
      // Escape in a text field elsewhere (the address search) is that field's own.
      onEscapeKeyDown={(event) => {
        if (event.target instanceof HTMLElement && event.target.matches("input, textarea, select")) event.preventDefault();
      }}
      className="absolute inset-x-3 bottom-3 z-10 flex max-h-[62%] flex-col overflow-hidden rounded-[20px] border border-line-soft bg-white shadow-[0_16px_40px_-16px_var(--color-shadow)] lg:inset-x-auto lg:top-5 lg:right-5 lg:bottom-5 lg:max-h-none lg:w-[380px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line-soft px-5 pt-5 pb-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Dialog.Title ref={titleRef} tabIndex={-1} className="outline-none font-display text-xl leading-tight font-semibold tracking-[-0.02em]">{heading}</Dialog.Title>
          <p className="text-[13px] text-muted" aria-live="polite">
            {subheading ?? (loading ? "Gegevens laden…" : result?.status === "error" ? "Gegevens laden lukt nu niet" : null)}
          </p>
        </div>
        <Dialog.Close
          aria-label="Sluiten"
          className={`-mt-2.5 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink ${focus}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Dialog.Close>
      </div>

      <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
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

        {energie && <BouwdelenSection bouwdelen={energie.bouwdelen} apartment={pand.woningen > 1} />}

        {energie && <EnergieSections energie={energie} apartment={pand.woningen > 1} />}

        {detail ? (
          <Details pand={pand} detail={detail} />
        ) : loading ? (
          <div className="flex flex-col gap-2" aria-hidden="true">
            {[0, 1, 2].map((row) => (
              <div key={row} className="h-[52px] animate-pulse rounded-2xl bg-surface" />
            ))}
          </div>
        ) : null}
      </div>
    </Dialog.Content>
    </Dialog.Root>
  );
}

function Details({ pand, detail }: { pand: SelectedPand; detail: PandDetail }) {
  const { adressen, adressenTotaal, ligging } = detail;
  const single = adressenTotaal === 1 ? adressen[0] : null;
  const woz = wozSummary(adressen);
  return (
    <div className="flex flex-col gap-2">
      <Section title="WOZ-waarde" open>
        {!woz ? (
          <p className="text-sm text-muted">Geen WOZ-waarde gevonden.</p>
        ) : single ? (
          <Rows
            rows={[
              ["WOZ-waarde", euro.format(woz.gemiddeld)],
              ["Peildatum", formatPeildatum(woz.peildatum)],
            ]}
          />
        ) : (
          <Rows
            rows={[
              ["Gemiddeld", euro.format(woz.gemiddeld)],
              ["Laagste – hoogste", woz.laagst === woz.hoogst ? euro.format(woz.laagst) : `${euro.format(woz.laagst)} – ${euro.format(woz.hoogst)}`],
              ["Peildatum", formatPeildatum(woz.peildatum)],
              ["Gebaseerd op", `${woz.aantal} van ${number.format(adressenTotaal)} adressen`],
            ]}
          />
        )}
        <p className="text-xs text-muted">Bron: WOZ-waardeloket</p>
      </Section>

      <Section title="Basisgegevens">
        <Rows
          rows={[
            single && ["Adres", single.adres],
            ["BAG pand ID", <Id key="pand" id={detail.id} note={detail.status} />],
            single && ["BAG verblijfsobject ID", <Id key="vbo" id={single.vbo} note={single.status} />],
            single?.nummeraanduiding && ["BAG adres ID", <Id key="adres" id={single.nummeraanduiding} />],
            ["BAG functie", "Woonfunctie"],
            ["Bouwjaar", pand.bouwjaar ?? "Onbekend"],
            single && ["Gebruiksoppervlakte", single.oppervlakte ? `${number.format(single.oppervlakte)} m²` : "Onbekend"],
          ]}
        />
        <a
          href={`https://bagviewer.kadaster.nl/lvbag/bag-viewer/?objectId=${detail.id}`}
          target="_blank"
          rel="noreferrer"
          className={`self-start text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink ${focus}`}
        >
          Bekijk in de BAG-viewer<span className="sr-only"> (opent in nieuw venster)</span>
        </a>
      </Section>

      {ligging && (
        <Section title="Ligging">
          <Rows
            rows={[
              ligging.buurt && ["Buurt", `${ligging.buurt.naam} (${ligging.buurt.code.replace(/^BU/, "")})`],
              ligging.wijk && ["Wijk", `${ligging.wijk.naam} (${ligging.wijk.code.replace(/^WK/, "")})`],
              ligging.gemeente && ["Gemeente", `${ligging.gemeente.naam} (${ligging.gemeente.code})`],
              ligging.provincie && ["Provincie", `${ligging.provincie.naam} (${ligging.provincie.code.replace(/^PV/, "")})`],
              ligging.percelen.length > 0 && ["Kadastraal perceel", ligging.percelen.join(", ")],
              ligging.rd && ["RD x, y", `${decimal.format(ligging.rd[0])}, ${decimal.format(ligging.rd[1])}`],
              ligging.ll && ["Lengte-, breedtegraad", `${coordinate.format(ligging.ll[0])}, ${coordinate.format(ligging.ll[1])}`],
            ]}
          />
          {!single && <p className="text-xs text-muted">Van het eerste adres in het pand.</p>}
        </Section>
      )}

      {!single && (
        <Section title={`Adressen (${number.format(adressenTotaal)})`}>
          <ul className="flex flex-col divide-y divide-line-soft text-sm">
            {adressen.map((adres) => (
              <li key={adres.vbo} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0">{adres.adres.split(",")[0]}</span>
                <span className="shrink-0 text-right text-muted tabular-nums">
                  {[adres.oppervlakte && `${number.format(adres.oppervlakte)} m²`, adres.woz && euro.format(adres.woz.waarde)].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
          {adressen.length < adressenTotaal && (
            <p className="text-xs text-muted">
              De eerste {adressen.length} van {number.format(adressenTotaal)} adressen.
            </p>
          )}
          <p className="text-xs text-muted">WOZ-waarde van de eerste {detail.wozGezocht} adressen.</p>
        </Section>
      )}
    </div>
  );
}

const m2 = (value: number) => `${decimal.format(value)} m²`;

/** Traffic-light colour per score, like Homeplan's score step. */
const statusDot: Record<ScoreStatus, string> = {
  poor: "bg-label-f",
  fair: "bg-label-e",
  good: "bg-label-b",
  none: "bg-line-strong",
};

type Onderdeel = { naam: string; staat: string; status: ScoreStatus; extra?: [string, React.ReactNode][] };

/** Every building part and installation, grouped like a cartotheek: state and area as the model assumes them. */
function BouwdelenSection({ bouwdelen: b, apartment }: { bouwdelen: Bouwdelen; apartment: boolean }) {
  const isolatie = (naam: string, deel: Bouwdelen["gevel" | "vloer" | "platDak" | "schuinDak"], extra: [string, React.ReactNode][] = []): Onderdeel | null =>
    deel.staat === "absent" || deel.oppervlakte <= 0
      ? null
      : { naam, staat: staatNamen.isolatie[deel.staat], status: roofLevels[deel.staat], extra: [["Oppervlakte", m2(deel.oppervlakte)], ...extra] };
  const glas = (naam: string, deel: Bouwdelen["glasBeneden"]): Onderdeel | null =>
    deel.oppervlakte <= 0 ? null : { naam, staat: staatNamen.glas[deel.staat], status: glassTypes[deel.staat], extra: [["Oppervlakte", m2(deel.oppervlakte)]] };
  const panelen: [string, React.ReactNode][] =
    b.panelen.aantal > 0 ? [["Zonnepanelen die passen", `${b.panelen.aantal} (${number.format(b.panelen.wp)} Wp)`]] : [];
  const dakPanelen = b.platDak.staat !== "absent" && b.schuinDak.staat !== "absent" ? [] : panelen;

  const groepen: { titel: string; onderdelen: (Onderdeel | null)[]; noot?: string }[] = [
    {
      titel: "Gevels en wanden",
      onderdelen: [
        isolatie("Gevel", b.gevel),
        glas(b.glasBoven.oppervlakte > 0 ? "Glas begane grond (leefruimte)" : "Glas", b.glasBeneden),
        glas("Glas verdieping (slaapruimte)", b.glasBoven),
      ],
    },
    {
      titel: "Daken",
      onderdelen: [isolatie("Plat dak", b.platDak, dakPanelen), isolatie("Schuin dak", b.schuinDak, dakPanelen)],
      noot:
        b.platDak.staat !== "absent" && b.schuinDak.staat !== "absent" && b.panelen.aantal > 0
          ? `Samen passen er zo'n ${b.panelen.aantal} zonnepanelen op (${number.format(b.panelen.wp)} Wp).`
          : apartment
            ? "Het dak hoort bij het gebouw, niet bij een woning."
            : undefined,
    },
    {
      titel: "Begane grondvloer",
      onderdelen: [isolatie("Vloer", b.vloer)],
      noot: apartment ? "De vloer hoort bij het gebouw, niet bij een woning." : undefined,
    },
    {
      titel: "Installaties",
      onderdelen: [
        { naam: "Verwarming", staat: staatNamen.verwarming[b.verwarming], status: heatingTypes[b.verwarming] },
        { naam: "Warm water", staat: staatNamen.warmWater[b.verwarming], status: heatingTypes[b.verwarming] },
        { naam: "Ventilatie", staat: staatNamen.ventilatie[b.ventilatie], status: ventilationTypes[b.ventilatie] },
        { naam: "Koken", staat: staatNamen.koken[b.koken], status: cookingTypes[b.koken] },
        { naam: "Zonnepanelen", staat: "Geen", status: "none" },
      ],
    },
  ];

  return (
    <Section title="Bouwdelen">
      {groepen.map(({ titel, onderdelen, noot }) => {
        const zichtbaar = onderdelen.filter((onderdeel): onderdeel is Onderdeel => onderdeel !== null);
        return (
          <div key={titel} className="flex flex-col gap-2">
            <h3 className="text-[13px] font-semibold tracking-[0.02em] text-muted-strong uppercase">{titel}</h3>
            {zichtbaar.length === 0 ? (
              <p className="text-sm text-muted">{noot ?? "Niet aanwezig."}</p>
            ) : (
              <>
                <ul className="flex flex-col gap-1.5">
                  {zichtbaar.map(({ naam, staat, status, extra }) => (
                    <li key={naam} className="flex flex-col gap-1 rounded-xl bg-surface px-3 py-2.5 text-sm">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{naam}</span>
                        <span className="flex shrink-0 items-center gap-1.5 text-right font-medium whitespace-nowrap">
                          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${statusDot[status]}`} />
                          {staat}
                        </span>
                      </span>
                      {extra?.map(([label, value]) => (
                        <span key={label} className="flex justify-between gap-3 text-[13px] text-muted-strong">
                          <span>{label}</span>
                          <span className="tabular-nums">{value}</span>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
                {noot && zichtbaar.length > 0 && !apartment && <p className="text-xs text-muted">{noot}</p>}
              </>
            )}
          </div>
        );
      })}
      <p className="text-xs text-muted">
        {apartment ? "Voor een gemiddelde woning in dit gebouw. " : ""}
        Aangenomen op basis van bouwjaar, woningtype, oppervlakte en energielabel, met het rekenmodel van de
        Energiecheck; geen opname ter plekke. Oppervlakten zijn een grove schatting.
      </p>
    </Section>
  );
}

const kwh = (value: number) => `${number.format(Math.round(value / 10) * 10)} kWh`;
const m3 = (value: number) => `${number.format(Math.round(value / 10) * 10)} m³`;
const kg = (value: number) => `${number.format(Math.round(value / 10) * 10)} kg`;
const perJaar = (value: number) => `${euro.format(Math.round(value / 10) * 10)} per jaar`;

/** Energy today and after each improvement package, from the planner's model (`~/lib/energie`). */
function EnergieSections({ energie: { nu, scenarios: alle }, apartment }: { energie: Energie; apartment: boolean }) {
  // A package that saves nothing (e.g. an A+++ home that has it all) is no improvement: leave it out.
  const scenarios = alle.filter((scenario) => Math.round(scenario.besparing / 10) * 10 > 0);
  const basis = apartment
    ? "Schatting voor een gemiddelde woning in dit gebouw, met het rekenmodel van de Energiecheck."
    : "Schatting met het rekenmodel van de Energiecheck.";
  const aannames = "Op basis van bouwjaar, oppervlakte, woningtype en energielabel; met 3 bewoners, gemiddelde tarieven en nog geen zonnepanelen.";
  return (
    <div className="flex flex-col gap-2">
      <Section title="Energie nu" open>
        <Rows rows={standRows(nu)} />
        <p className="text-xs text-muted">
          {basis} {aannames}
        </p>
      </Section>

      <Section title="Verbeteren">
        {scenarios.length === 0 ? (
          <p className="text-[15px] leading-snug">
            Er zijn geen verbeteringen gevonden die op deze woning nog besparen. De woning is al zo zuinig als de
            pakketten haar kunnen maken.
          </p>
        ) : (
        <>
        <Accordion.Root type="multiple" className="flex flex-col gap-2">
          {scenarios.map((scenario) => (
            <Accordion.Item key={scenario.id} value={scenario.id} className="rounded-2xl bg-surface">
              <Accordion.Header>
              <Accordion.Trigger
                className={`group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left hover:bg-line-soft ${focus}`}
              >
                <span className="text-[15px] leading-snug font-semibold">{nl(scenario.naam)}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="sr-only">: label {nu.label} wordt {scenario.label}</span>
                  <span className="flex items-center gap-1" aria-hidden="true">
                    <LabelBadge label={nu.label} />
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true" className="text-muted">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                    <LabelBadge label={scenario.label} />
                  </span>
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
                    className="text-muted transition-transform group-data-[state=open]:rotate-180"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="flex flex-col gap-3 px-3.5 pt-1 pb-3">
              <Rows
                rows={[
                  ["Besparing", perJaar(scenario.besparing)],
                  ["Investering na subsidie", `${euro.format(Math.round(scenario.netto / 100) * 100)} (subsidie ${euro.format(Math.round(scenario.subsidie / 100) * 100)})`],
                  ["Terugverdientijd", scenario.terugverdientijd ? `${Math.round(scenario.terugverdientijd)} jaar` : "Niet terug te verdienen"],
                  ...standRows(scenario).filter(([label]) => label !== "Energielabel"),
                ]}
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] text-muted-strong">Maatregelen</span>
                <ul className="flex flex-wrap gap-1.5">
                  {scenario.maatregelen.map((key) => (
                    <li key={key} className="rounded-full border border-line-mid bg-white px-2.5 py-1 text-[13px] font-medium">
                      {maatregelNamen[key]}
                    </li>
                  ))}
                </ul>
              </div>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
        <p className="text-xs text-muted">
          Per pakket de vaste maatregelen die bij deze woning passen. Bedragen zijn gemiddelden, geen offerte; ISDE en
          gemeentelijke subsidies zijn meegerekend.
        </p>
        </>
        )}
      </Section>
    </div>
  );
}

function standRows(stand: EnergieStand): [string, React.ReactNode][] {
  return [
    ["Energielabel", <LabelBadge key="label" label={stand.label} />],
    ["Primair fossiel energiegebruik (EP2)", `${number.format(Math.round(stand.ep2))} kWh/m² per jaar`],
    ["Gas", `${m3(stand.gas)} per jaar`],
    ["Stroom", `${kwh(stand.stroom)} per jaar`],
    ["CO₂-uitstoot", `${kg(stand.co2)} per jaar`],
    ["Energiekosten", perJaar(stand.kosten)],
  ];
}

function LabelBadge({ label }: { label: EnergyLabel }) {
  return (
    <span className={`inline-flex h-6 min-w-7 items-center justify-center rounded-[6px] border px-1.5 font-display text-[13px] font-bold ${labelFill[label]}`}>
      {label}
    </span>
  );
}

/** A collapsible group of facts, closed by default. */
function Section({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <Collapsible.Root defaultOpen={open} className="rounded-2xl border border-line-soft">
      <Collapsible.Trigger
        className={`group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-4 text-left text-[15px] font-semibold hover:bg-surface ${focus}`}
      >
        {title}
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
      <Collapsible.Content className="flex flex-col gap-3 px-4 pt-1 pb-4">{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}

/** Label–value rows; falsy rows are left out. */
function Rows({ rows }: { rows: (readonly [string, React.ReactNode] | false | null | undefined | "")[] }) {
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      {rows.filter(Boolean).map((row) => {
        const [label, value] = row as readonly [string, React.ReactNode];
        return (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-[13px] text-muted-strong">{label}</dt>
            <dd className="font-medium break-words text-ink">{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** A BAG identificatie with its status. */
function Id({ id, note }: { id: string; note?: string | null }) {
  return (
    <span>
      <span className="tabular-nums">{id}</span>
      {note && <span className="text-muted"> ({note})</span>}
    </span>
  );
}

/** The energielabel: registered (with the spread over the woningen of an apartment building) or estimated. */
function LabelFact({ pand }: { pand: SelectedPand }) {
  const registered = energyLabels.filter((label) => pand.labels[label]);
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
