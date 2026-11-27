import { useMemo, useState } from "react";

import type { Buurt, BuurtState } from "~/lib/buurt";
import { planModelFor } from "~/lib/energie";
import { energieOverzicht, kenmerken, labelVerdeling, type BouwdeelOverzicht, type ScenarioOverzicht } from "~/lib/overzicht";
import type { Pand } from "~/lib/panden";
import type { PandenState } from "~/lib/use-panden";
import type { Found } from "~/routes/layout";
import { nl, useTenant } from "~/tenants/context";

import { AreaTrend, Card, chart, Compare, CompareTrend, Donut, HBars, Stat, type Bar } from "./charts";
import { labelToken } from "./label-style";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const number = new Intl.NumberFormat("nl-NL");
const decimal = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 });
const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** Rounded to `step` and written with thousands separators. */
const round = (value: number, step = 10) => number.format(Math.round(value / step) * step);
const kwh = (value: number) => `${round(value)} kWh`;
const m3 = (value: number) => `${round(value)} m³`;
const kg = (value: number) => `${round(value)} kg`;
const bedrag = (value: number) => euro.format(Math.round(value / 100) * 100);
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");

const labelColor = (label: keyof typeof labelToken) => `var(${labelToken[label]})`;
/** Colour per state of a building part in the shadcn palette: worse is lighter, better is darker. */
const staatKleur: Record<string, string> = {
  none: chart(1),
  limited: chart(2),
  fair: chart(3),
  good: chart(4),
  excellent: chart(5),
  single: chart(1),
  double: chart(2),
  hrpp: chart(4),
  triple: chart(5),
};

/** Every year from the first to the last, 0 where none was registered: a time series for the area chart. */
function perJaar(rows: { naam: string; aantal: number }[]) {
  if (!rows.length) return [];
  const byYear = new Map(rows.map(({ naam, aantal }) => [Number(naam), aantal]));
  const [first, last] = [Number(rows[0].naam), Number(rows.at(-1)!.naam)];
  return Array.from({ length: last - first + 1 }, (_, i) => ({ naam: String(first + i), waarde: byYear.get(first + i) ?? 0 }));
}

const secties = [
  { id: "kenmerken", titel: "Woningkenmerken" },
  { id: "energie", titel: "Energie" },
  { id: "isolatie", titel: "Isolatie" },
  { id: "pakketten", titel: "Verbeterpakketten" },
  { id: "buurt", titel: "Buurt" },
] as const;

/**
 * The overzicht of the found woningen that pass the filters, like a cartotheek dashboard: woningkenmerken, energy,
 * insulation and every improvement package over all of them, plus the CBS key figures of the buurt.
 */
export function Overzicht({ found, panden, shown, buurt }: { found: Found | null; panden: PandenState; shown: Pand[] | null; buurt: BuurtState }) {
  const { slug } = useTenant();

  const k = useMemo(() => (shown ? kenmerken(shown) : null), [shown]);
  const labels = useMemo(() => (shown ? labelVerdeling(shown) : null), [shown]);
  const energie = useMemo(() => (shown ? energieOverzicht(shown, planModelFor(slug)) : null), [shown, slug]);

  if (!found) return <Melding>Zoek een adres of postcode om een overzicht van de woningen te zien.</Melding>;
  if (!panden || panden.status === "loading") return <Melding>Woningen laden…</Melding>;
  if (panden.status === "error") return <Melding>Woningen laden lukt nu niet.</Melding>;
  if (!panden.panden.length) return <Melding>Geen woningen op dit adres.</Melding>;

  const loaded = panden.panden.reduce((sum, pand) => sum + pand.woningen, 0);
  const buurtData = buurt?.status === "ok" ? buurt.buurt : null;
  const buurtNote = !buurt ? "Buurtgegevens laden…" : buurt.status === "error" ? "Buurtgegevens laden lukt nu niet." : "Geen buurtgegevens voor deze plek.";

  return (
    <div className="flex flex-col gap-6 px-5 py-6 lg:flex-row lg:gap-8 lg:px-8">
      <nav aria-label="Secties" className="lg:sticky lg:top-6 lg:w-48 lg:shrink-0 lg:self-start">
        <ul className="flex gap-1.5 overflow-x-auto lg:flex-col lg:gap-0.5">
          {secties.map(({ id, titel }) => (
            <li key={id} className="shrink-0">
              <a
                href={`#${id}`}
                className={`flex h-10 items-center rounded-full border border-line-soft bg-white px-3.5 text-sm font-semibold whitespace-nowrap text-muted-strong hover:text-ink lg:rounded-xl lg:border-0 lg:bg-transparent lg:hover:bg-white ${focus}`}
              >
                {titel}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <header className="flex flex-col gap-1">
          <h2 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.02em]">Overzicht</h2>
          <p className="text-[15px] text-muted-strong">
            {number.format(k!.woningen)} {k!.woningen === 1 ? "woning" : "woningen"} in {number.format(k!.panden)}{" "}
            {k!.panden === 1 ? "gebouw" : "gebouwen"}
            {k!.woningen < loaded && ` (gefilterd, van ${number.format(loaded)})`} · {found.address}
          </p>
        </header>

        {k!.woningen === 0 ? (
          <Melding>Geen woningen die aan de filters voldoen.</Melding>
        ) : (
          <>
            <Sectie id="kenmerken" titel="Woningkenmerken">
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Woningen" value={number.format(k!.woningen)} />
                <Stat label="Meest voorkomend bouwjaar" value={k!.bouwjaar ?? "Onbekend"} />
                <Stat label="Gemiddelde gebruiksoppervlakte" value={k!.oppervlakte === null ? "Onbekend" : `${number.format(k!.oppervlakte)} m²`} />
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                <Card
                  title="Bouwperiode"
                  note="Woningen per bouwperiode"
                  footer={
                    count(k!.bouwperiode, "Onbekend") > 0 && (
                      <span className="leading-none text-muted-foreground">
                        Bouwjaar onbekend: {number.format(count(k!.bouwperiode, "Onbekend"))} woningen
                      </span>
                    )
                  }
                >
                  <AreaTrend
                    label="Woningen per bouwperiode"
                    serie="Woningen"
                    rows={k!.bouwperiode.filter(({ naam }) => naam !== "Onbekend").map(({ naam, aantal }) => ({ naam, waarde: aantal }))}
                  />
                </Card>
                <Card title="Gebruiksoppervlakte">
                  <HBars label="Woningen per gebruiksoppervlakte" rows={bars(k!.oppervlakteGroepen)} />
                </Card>
                <Card title="Woningtype">
                  <HBars label="Woningen per woningtype" rows={bars(k!.types)} />
                </Card>
              </div>
            </Sectie>

            <Sectie id="energie" titel="Energie">
              {energie!.berekend > 0 && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                    <Stat label="Gasverbruik" value={`${m3(energie!.nu.gas)}`} note="per jaar, alle woningen samen" />
                    <Stat label="Stroomverbruik" value={`${kwh(energie!.nu.stroom)}`} note="per jaar, alle woningen samen" />
                    <Stat label="CO₂-uitstoot" value={`${kg(energie!.nu.co2)}`} note="per jaar, alle woningen samen" />
                    <Stat label="Gemiddeld EP2" value={`${number.format(Math.round(energie!.nu.ep2))} kWh/m²`} note="primair fossiel, per jaar" />
                  </div>
                  {buurtData && (buurtData.energie.gas !== null || buurtData.energie.stroom !== null) && (
                    <div className="grid gap-3 xl:grid-cols-2">
                      {buurtData.energie.gas !== null && (
                        <Card title="Gemiddeld gasverbruik per woning" note={`Geschat voor de selectie; gemeten in buurt ${buurtData.naam} (CBS ${buurtData.jaar})`}>
                          <HBars
                            label="Gemiddeld gasverbruik"
                            labels={{ waarde: "Per woning per jaar" }}
                            format={m3}
                            rows={[
                              { naam: "Selectie", waarde: energie!.nu.gas / energie!.berekend, kleur: chart(3) },
                              { naam: "Buurt", waarde: buurtData.energie.gas, kleur: chart(1) },
                            ]}
                          />
                        </Card>
                      )}
                      {buurtData.energie.stroom !== null && (
                        <Card title="Gemiddeld stroomverbruik per woning" note={`Selectie zonder zonnepanelen; buurt: levering van het net (CBS ${buurtData.jaar})`}>
                          <HBars
                            label="Gemiddeld stroomverbruik"
                            labels={{ waarde: "Per woning per jaar" }}
                            format={kwh}
                            rows={[
                              { naam: "Selectie", waarde: energie!.nu.stroom / energie!.berekend, kleur: chart(3) },
                              { naam: "Buurt", waarde: buurtData.energie.stroom, kleur: chart(1) },
                            ]}
                          />
                        </Card>
                      )}
                    </div>
                  )}
                </>
              )}
              <div className="grid gap-3 xl:grid-cols-2">
                <Card title="Energielabel" note="Geregistreerd bij EP-Online; gestreept: geschat op bouwjaar.">
                  <HBars
                    label="Woningen per energielabel"
                    labels={{ waarde: "Geregistreerd", extra: "Geschat" }}
                    rows={[
                      ...labels!.labels
                        .filter(({ geregistreerd, geschat }) => geregistreerd + geschat > 0)
                        .map(({ label, geregistreerd, geschat }) => ({ naam: label, waarde: geregistreerd, extra: geschat, kleur: labelColor(label) })),
                      ...(labels!.zonder ? [{ naam: "Geen label", waarde: labels!.zonder, kleur: "var(--color-line-strong)" }] : []),
                    ]}
                  />
                </Card>
                {labels!.jaren.length > 0 && (
                  <Card title="Registratiejaar energielabel" note="Geregistreerde woningen, per jaar van de nieuwste registratie in hun gebouw.">
                    <AreaTrend label="Geregistreerde woningen per jaar" serie="Geregistreerd" rows={perJaar(labels!.jaren)} />
                  </Card>
                )}
              </div>
              {energie!.onbekend > 0 && (
                <p className="text-[13px] text-muted">
                  {number.format(energie!.onbekend)} {energie!.onbekend === 1 ? "woning telt" : "woningen tellen"} niet mee in het
                  energiegebruik: bouwjaar of oppervlakte is onbekend.
                </p>
              )}
            </Sectie>

            <Sectie id="isolatie" titel="Isolatie en installaties">
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {energie!.bouwdelen
                  .filter(({ totaal }) => totaal > 0)
                  .map((deel) => (
                    <BouwdeelKaart key={deel.naam} deel={deel} />
                  ))}
                {energie!.panelen.aantal > 0 && (
                  <Card title="Zonnepanelen" note="Wat er op de daken past; waar al panelen liggen is niet bekend.">
                    <div className="flex flex-col gap-1">
                      <span className="font-display text-3xl leading-tight font-bold tracking-tight tabular-nums">
                        {round(energie!.panelen.aantal, 1)} panelen
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {decimal.format(energie!.panelen.kwp)} kWp op {number.format(energie!.panelen.woningen)} woningen
                      </span>
                    </div>
                  </Card>
                )}
              </div>
            </Sectie>

            <Sectie id="pakketten" titel="Verbeterpakketten">
              <Pakketten scenarios={energie!.scenarios} />
            </Sectie>
          </>
        )}

        <Sectie id="buurt" titel={buurtData ? `Buurt ${buurtData.naam}` : "Buurt"}>
          {buurtData ? <BuurtSectie buurt={buurtData} /> : <p className="text-[15px] text-muted-strong">{buurtNote}</p>}
        </Sectie>

        <footer className="flex flex-col gap-1 border-t border-line-soft pt-4 text-xs text-muted">
          <span>
            Bronnen: BAG (Kadaster), 3D BAG, EP-Online (RVO), CBS Kerncijfers wijken en buurten
            {buurtData ? ` ${buurtData.jaar}${buurtData.inkomen ? ` en ${buurtData.inkomen.jaar}` : ""}` : ""}.
          </span>
          <span>
            Energiegebruik, bouwdelen en pakketten zijn schattingen met het rekenmodel van de Energiecheck, op basis van
            bouwjaar, woningtype, oppervlakte en energielabel; geen opname ter plekke.
          </span>
        </footer>
      </div>
    </div>
  );
}

const count = (rows: { naam: string; aantal: number }[], naam: string) => rows.find((row) => row.naam === naam)?.aantal ?? 0;
const bars = (rows: { naam: string; aantal: number }[]): Bar[] => rows.map(({ naam, aantal }) => ({ naam, waarde: aantal }));

function Melding({ children }: { children: React.ReactNode }) {
  return <p className="px-8 py-10 text-[15px] text-muted-strong">{children}</p>;
}

function Sectie({ id, titel, children }: { id: string; titel: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titel`} className="flex scroll-mt-6 flex-col gap-3">
      <h2 id={`${id}-titel`} className="font-display text-[22px] font-semibold tracking-[-0.02em]">
        {titel}
      </h2>
      {children}
    </section>
  );
}

function BouwdeelKaart({ deel }: { deel: BouwdeelOverzicht }) {
  return (
    <Card
      title={deel.naam}
      note="Woningen per staat"
      footer={
        <>
          <span className="leading-none font-medium">{pct(deel.matig, deel.totaal)} matig of slecht geïsoleerd</span>
          <span className="leading-none text-muted-foreground">
            {number.format(deel.matig)} van {number.format(deel.totaal)} woningen
          </span>
        </>
      }
    >
      <Donut
        label={`${deel.naam}: woningen per staat`}
        parts={deel.staten.map(({ key, naam, aantal }) => ({ naam, waarde: aantal, kleur: staatKleur[key] ?? "var(--color-line-strong)" }))}
      />
    </Card>
  );
}

/** One package at a time, picked from chips. */
function Pakketten({ scenarios }: { scenarios: ScenarioOverzicht[] }) {
  const [id, setId] = useState(scenarios[0]?.id);
  const scenario = scenarios.find((s) => s.id === id) ?? scenarios[0];
  if (!scenario) return <p className="text-[15px] text-muted-strong">Deze gemeente heeft geen verbeterpakketten.</p>;
  const totaal = scenario.mogelijk + scenario.behaald;
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Pakket" className="flex flex-wrap gap-1.5">
        {scenarios.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={s.id === scenario.id}
            onClick={() => setId(s.id)}
            className={`h-10 rounded-full border px-4 text-sm font-semibold ${
              s.id === scenario.id ? "border-brand bg-brand text-brand-contrast" : "border-line-mid bg-white text-ink hover:border-ink"
            } ${focus}`}
          >
            {nl(s.naam)}
          </button>
        ))}
      </div>

      {scenario.mogelijk === 0 ? (
        <p className="text-[15px] text-muted-strong">Dit pakket levert bij geen van deze woningen nog een besparing op.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <Stat label="Woningen die verbeteren" value={number.format(scenario.mogelijk)} note={`van ${number.format(totaal)}; ${number.format(scenario.behaald)} hebben het al`} />
            <Stat label="Totale investering" value={bedrag(scenario.investering)} note={`na subsidie ${bedrag(scenario.netto)}`} />
            <Stat label="Gemiddeld per woning" value={bedrag(scenario.investering / scenario.mogelijk)} note={`na subsidie ${bedrag(scenario.netto / scenario.mogelijk)}`} />
            <Stat label="Besparing" value={`${bedrag(scenario.besparing)}`} note="per jaar, alle woningen samen" />
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            <Card title="Investering per maatregel" note="Aanschaf voor alle woningen samen, vóór subsidie.">
              <HBars
                label="Investering per maatregel"
                labels={{ waarde: "Aanschaf" }}
                format={bedrag}
                rows={[...scenario.perMaatregel].sort((a, b) => b.aankoop - a.aankoop).map(({ naam, aankoop }) => ({ naam, waarde: aankoop }))}
              />
            </Card>
            <Card title="Energielabel na het pakket">
              <HBars label="Woningen per energielabel na het pakket" rows={scenario.labels.map(({ label, aantal }) => ({ naam: label, waarde: aantal, kleur: labelColor(label) }))} />
            </Card>
            <Card title="Gasverbruik" note="Per jaar, alle woningen samen" footer={<CompareTrend nu={scenario.nu.gas} na={scenario.na.gas} format={m3} />}>
              <Compare label="Gasverbruik nu en na het pakket" nu={scenario.nu.gas} na={scenario.na.gas} format={m3} />
            </Card>
            <Card title="Stroomverbruik" note="Per jaar, alle woningen samen" footer={<CompareTrend nu={scenario.nu.stroom} na={scenario.na.stroom} format={kwh} />}>
              <Compare label="Stroomverbruik nu en na het pakket" nu={scenario.nu.stroom} na={scenario.na.stroom} format={kwh} />
            </Card>
            <Card title="CO₂-uitstoot" note="Per jaar, alle woningen samen" footer={<CompareTrend nu={scenario.nu.co2} na={scenario.na.co2} format={kg} />}>
              <Compare label="CO₂-uitstoot nu en na het pakket" nu={scenario.nu.co2} na={scenario.na.co2} format={kg} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function BuurtSectie({ buurt }: { buurt: Buurt }) {
  const cbs = `CBS ${buurt.jaar}`;
  const n = (value: number | null, format = (v: number) => number.format(v)) => (value === null ? "Onbekend" : format(value));
  const percent = (value: number | null) => n(value, (v) => `${number.format(v)}%`);
  const rows = (items: { naam: string; aantal: number | null }[]) => items.filter(({ aantal }) => aantal !== null).map(({ naam, aantal }) => ({ naam, waarde: aantal! }));
  const leeftijd = rows(buurt.leeftijd.map(({ groep, aantal }) => ({ naam: groep, aantal })));
  const huishoudens = buurt.huishoudtypen.filter(({ aantal }) => aantal !== null);
  const opleiding = rows(buurt.opleiding.map(({ niveau, aantal }) => ({ naam: niveau, aantal })));
  const huishoudKleur = [chart(1), chart(3), chart(5)];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <Stat label="Inwoners" value={n(buurt.inwoners)} note={cbs} />
        <Stat label="Huishoudens" value={n(buurt.huishoudens)} note={buurt.huishoudgrootte === null ? cbs : `gemiddeld ${decimal.format(buurt.huishoudgrootte)} personen · ${cbs}`} />
        {buurt.inkomen && <Stat label="Gemiddeld inkomen" value={euro.format(buurt.inkomen.perInwoner)} note={`per inwoner · CBS ${buurt.inkomen.jaar}`} />}
        <Stat label="Arbeidsparticipatie" value={percent(buurt.arbeidsparticipatie)} note={cbs} />
        <Stat label="Gemiddelde WOZ-waarde" value={n(buurt.woningen.wozGemiddeld, (v) => euro.format(v))} note={cbs} />
        <Stat label="Koopwoningen" value={percent(buurt.woningen.koopPct)} note={buurt.woningen.huurPct === null ? cbs : `huur ${buurt.woningen.huurPct}%, waarvan corporatie ${buurt.woningen.corporatiePct ?? "?"}% · ${cbs}`} />
        <Stat label="Woningen met zonnestroom" value={percent(buurt.energie.zonnestroomPct)} note={cbs} />
        <Stat label="Aardgasvrije woningen" value={percent(buurt.energie.aardgasvrijPct)} note={cbs} />
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        {leeftijd.length > 0 && (
          <Card title="Leeftijdsopbouw" note={cbs}>
            <HBars label="Inwoners per leeftijd" labels={{ waarde: "Inwoners" }} rows={leeftijd} />
          </Card>
        )}
        {huishoudens.length > 0 && (
          <Card title="Huishoudens" note={cbs}>
            <Donut label="Huishoudens per soort" eenheid="huishoudens" parts={huishoudens.map(({ type, aantal }, i) => ({ naam: type, waarde: aantal!, kleur: huishoudKleur[i] }))} />
          </Card>
        )}
        {opleiding.length > 0 && (
          <Card title="Opleidingsniveau" note={`Inwoners van 15 tot 75 jaar · ${cbs}`}>
            <HBars label="Inwoners per opleidingsniveau" labels={{ waarde: "Inwoners" }} rows={opleiding} />
          </Card>
        )}
      </div>
      <p className="text-xs text-muted">
        Cijfers van de buurt waarin het gezochte adres (of het midden van de postcode) ligt; CBS rondt aantallen af op 5.
        {buurt.autosPerHuishouden !== null && ` Auto's per huishouden: ${decimal.format(buurt.autosPerHuishouden)}.`}
      </p>
    </>
  );
}
