import { orientations } from "~/forms/home-plan";
import { roofTypes, type AddressResult } from "~/lib/address-lookup";
import { buildPeriodFor } from "~/lib/build-period";
import { decimal1, int } from "~/lib/format";
import { maxPanelsFor } from "~/lib/roof";
import { usePlanModel } from "~/tenants/context";
import { hintClass, Stat } from "./fields";

type Found = Extract<AddressResult, { status: "found" }>;

const validUntil = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** What the lookup found about the building beyond the form fields: storeys, roof, solar roof and energielabel. */
export function LookupFacts({ result }: { result: Found }) {
  const { calc } = usePlanModel();
  const { solar } = result;
  const suitable = solar ? solar.flatM2 + solar.pitchedM2 : 0;
  const panels = solar ? maxPanelsFor(solar, calc.solar) : 0;
  const kwp = panels * calc.solar.panelKwp;

  const stats = [
    result.floors && { label: "Bouwlagen (schatting)", value: String(result.floors) },
    result.roofType && {
      label: result.roofPitchMax ? `Daktype · helling tot ${result.roofPitchMax}°` : "Daktype",
      value: roofTypes[result.roofType],
    },
    result.label && {
      label: result.labelValidUntil
        ? `Energielabel · geldig tot ${validUntil.format(new Date(result.labelValidUntil))}`
        : "Energielabel",
      value: result.label,
    },
  ].filter((stat) => Boolean(stat)) as { label: string; value: string }[];

  if (!stats.length && !solar) return null;

  return (
    <div className="mt-4 flex flex-col gap-3">
      {stats.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} />
          ))}
        </div>
      )}
      {solar && (
        <div className="rounded-2xl bg-surface px-5 py-[18px]">
          <h3 className="text-[13px] font-medium text-muted-strong">Zon-op-dak indicatie</h3>
          {suitable > 0 && panels > 0 ? (
            <>
              <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-4">
                <SolarFigure label="Geschikt dak" value={`${int(suitable)} m²`} />
                <SolarFigure label="Oriëntatie" value={orientations[solar.orient].label} />
                <SolarFigure label="Ruimte voor" value={`± ${panels} panelen`} sub={`≈ ${decimal1(kwp)} kWp`} />
                <SolarFigure label="Opbrengst" value={`≈ ${int(kwp * calc.solar.yieldPerKwp[solar.orient])} kWh`} sub="per jaar" />
              </div>
              <p className={`${hintClass} mt-3`}>
                Ruwe schatting uit het 3D-dakmodel (3DBAG), zonder schaduw, dakramen of schoorstenen.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink">
              Je dak ligt vooral op het noorden of is te steil. Zonnepanelen leveren hier minder op.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SolarFigure({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={hintClass}>{label}</span>
      <span className="font-display text-xl leading-none font-semibold tracking-[-0.02em] text-ink">{value}</span>
      {sub && <span className={hintClass}>{sub}</span>}
    </div>
  );
}

/** Bouwperiode for the chosen build year, with what homes of that age typically still need. */
export function BuildPeriodCard({ year }: { year: number }) {
  const period = buildPeriodFor(year);
  return (
    <section aria-label="Bouwperiode" className="rounded-2xl bg-surface px-5 py-[18px]">
      <h3 className="text-[13px] font-medium text-muted-strong">Bouwperiode · {period.range}</h3>
      <p className="mt-2 font-display text-xl leading-tight font-semibold tracking-[-0.02em] text-ink">{period.name}</p>
      <p className="mt-1.5 text-sm leading-normal text-ink">{period.summary}</p>
      <p className={`${hintClass} mt-3`}>Typische verbeterpunten:</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {period.improvements.map((item) => (
          <li key={item} className="rounded-full bg-white px-3 py-1.5 text-[13px] font-medium text-ink">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
