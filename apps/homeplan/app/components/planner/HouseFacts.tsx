import { useFormat, useT } from "~/i18n/context";
import { buildPeriodFor, buildPeriodIds } from "~/lib/build-period";
import { maxPanelsFor } from "~/lib/roof";
import { usePlanModel } from "~/tenants/context";
import { AnimatedText } from "./AnimatedText";
import { Stat, statCardClass } from "./fields";
import { type IconComponent, LayersIcon, RoofIcon } from "./icons";
import type { FoundHome } from "./lookup-context";

/** What the lookup found about the roof: storeys, roof type and a zon-op-dak indicatie. Shown on the solar step. */
export function RoofFacts({ result }: { result: FoundHome }) {
  const { calc } = usePlanModel();
  const t = useT();
  const { decimal1, int } = useFormat();
  const r = t.roof;
  const { solar } = result;
  const suitable = solar ? solar.flatM2 + solar.pitchedM2 : 0;
  const panels = solar ? maxPanelsFor(solar, calc.solar) : 0;
  const kwp = panels * calc.solar.panelKwp;

  const stats = [
    result.floors && { label: r.floors, value: String(result.floors), icon: LayersIcon },
    result.roofType && {
      icon: RoofIcon,
      label: result.roofPitchMax ? r.roofTypePitch(result.roofPitchMax) : r.roofType,
      value: t.roofTypes[result.roofType],
    },
  ].filter((stat) => Boolean(stat)) as { label: string; value: string; icon: IconComponent }[];

  if (!stats.length && !solar) return null;

  return (
    <section aria-label={r.section} className="flex flex-col gap-3">
      {stats.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} />
          ))}
        </div>
      )}
      {solar && (
        // Zon-op-dak in the tenant's brand colours, like the Bouwperiode card on step 2.
        <div className={`${statCardClass} bg-brand px-6 py-5 text-brand-contrast`}>
          <h3 className="text-sm opacity-90">{r.solarTitle}</h3>
          {suitable > 0 && panels > 0 ? (
            <>
              <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-4">
                <SolarFigure label={r.suitable} value={`${int(suitable)} m²`} />
                <SolarFigure label={r.orientation} value={t.orientations[solar.orient].label} />
                <SolarFigure label={r.roomFor} value={r.panels(panels)} sub={`≈ ${decimal1(kwp)} kWp`} />
                <SolarFigure label={r.yield} value={`≈ ${int(kwp * calc.solar.yieldPerKwp[solar.orient])} kWh`} sub={t.common.perYear} />
              </div>
              <p className="mt-4 text-[13px] leading-normal opacity-80">{r.source}</p>
            </>
          ) : (
            <p className="mt-2 text-sm">{r.unsuitable}</p>
          )}
        </div>
      )}
    </section>
  );
}

function SolarFigure({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-1 border-l-[3px] border-accent pl-3">
      <span className="text-[13px] leading-normal opacity-90">{label}</span>
      <span className="font-display text-xl leading-none font-bold tracking-tight">
        <AnimatedText value={value} />
      </span>
      {sub && <AnimatedText value={sub} className="text-[13px] leading-normal opacity-80" />}
    </div>
  );
}

/** Bouwperiode for the chosen build year, with what homes of that age typically still need. In the tenant's brand colours. */
export function BuildPeriodCard({ year }: { year: number }) {
  const t = useT();
  const current = buildPeriodFor(year);
  const period = t.buildPeriods[current];
  return (
    <section aria-label={t.buildPeriod.title} className={`${statCardClass} bg-brand px-6 py-6 text-brand-contrast sm:px-7`}>
      <h3 className="text-sm opacity-90">
        {t.buildPeriod.title} · <AnimatedText value={period.range} />
      </h3>
      <p className="mt-1 font-display text-3xl leading-tight font-bold tracking-tight">
        <AnimatedText value={period.name} />
      </p>
      {/* Where this period sits among all of them; decorative, the heading already says it. */}
      <ol aria-hidden="true" className="mt-4 flex gap-1">
        {buildPeriodIds.map((id) => (
          <li key={id} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ease-smooth ${id === current ? "bg-accent" : "bg-brand-contrast/25"}`} />
        ))}
      </ol>
      <p className="mt-4 text-sm leading-normal">
        <AnimatedText value={period.summary} />
      </p>
      <p className="mt-4 text-[13px] leading-normal opacity-90">{t.buildPeriod.improvements}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {period.improvements.map((item) => (
          <li key={item} className="rounded-full bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-contrast">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
