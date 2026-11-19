import type { HomePlan } from "~/forms/home-plan";
import { euro, euroCents, percent, years } from "~/lib/format";
import { usePlanModel, useTenant } from "~/tenants/context";
import { Card, hintClass, questionClass, Stat, StepHeading } from "../fields";

const row = "grid grid-cols-[1.4fr_1fr_1fr] items-center gap-4 border-t border-line-soft py-4 text-sm text-ink sm:grid-cols-[1.4fr_1fr_1fr_1fr]";
const num = "text-right tabular-nums";

export function OverviewStep({ plan }: { plan: HomePlan }) {
  const { calc } = usePlanModel();
  const { copy } = useTenant();
  return (
    <div className="flex flex-col gap-10">
      <StepHeading
        eyebrow="Jouw plan"
        title={
          <>
            Je kunt <span className="text-brand">{euro(plan.yearlySavings)}</span> per jaar besparen.
          </>
        }
      >
        Dat is {euro(plan.yearlySavings / 12)} per maand, bij een netto investering van {euro(plan.netInvestment)} die
        zich in ongeveer {years(plan.paybackYears)} terugverdient.
      </StepHeading>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3">
        <Stat label="Energiekosten nu" value={euro(plan.costNow)} />
        <Stat label="Na verduurzaming" value={euro(plan.costAfter)} />
        <Stat label="Terugverdientijd" value={years(plan.paybackYears)} />
        <Stat label="Minder CO₂" value={percent(plan.co2Reduction)} />
      </div>

      <div>
        <table className="w-full">
          <thead>
            <tr className={`${row} border-t-0 pt-0 text-xs font-semibold tracking-[0.08em] text-muted uppercase`}>
              <th className="text-left font-semibold">Maatregel</th>
              <th className={`${num} font-semibold`}>Besparing / jaar</th>
              <th className={`${num} hidden font-semibold sm:block`}>Investering</th>
              <th className={`${num} font-semibold`}>Terugverdientijd</th>
            </tr>
          </thead>
          <tbody>
            {plan.measures.map((m) => (
              <tr key={m.key} className={row}>
                <td className="flex flex-col gap-0.5">
                  <strong className="font-semibold">{m.name}</strong>
                  <span className={hintClass}>{m.detail}</span>
                </td>
                <td className={`${num} font-semibold text-brand`}>{euro(m.savings)}</td>
                <td className={`${num} hidden sm:block`}>{euro(m.investment)}</td>
                <td className={num}>{years(m.payback)}</td>
              </tr>
            ))}
            <tr className={`${row} font-semibold`}>
              <td>Totaal</td>
              <td className={`${num} text-brand`}>{euro(plan.yearlySavings)}</td>
              <td className={`${num} hidden sm:block`}>{euro(plan.netInvestment)}</td>
              <td className={num}>{years(plan.paybackYears)}</td>
            </tr>
          </tbody>
        </table>
        <p className={`${hintClass} mt-2`}>
          Investering vóór subsidie: {euro(plan.investment)} · Geschatte ISDE-subsidie: {euro(plan.subsidy)}
          {plan.localSubsidy > 0 && <> · Gemeentelijke subsidie: {euro(plan.localSubsidy)}</>}
          {plan.wozShare !== null && <> · {percent(plan.wozShare)} van je WOZ-waarde</>}.
        </p>
      </div>

      <LocalSchemes plan={plan} />

      <p className={hintClass}>
        Indicatieve schatting op basis van gangbare opbrengsten, prijzen en tarieven voor 2026; teruglevering na de
        salderingsregeling rekenen we tegen {euroCents(calc.energy.feedInTariff)}/kWh. Werkelijke resultaten hangen af van je woning en de offertes van
        installateurs.{copy.disclaimer && <> {copy.disclaimer}</>}
      </p>
    </div>
  );
}

/** Municipal subsidies and loans, plus the tenant's help/energy-desk call to action. */
function LocalSchemes({ plan }: { plan: HomePlan }) {
  const { schemes } = usePlanModel();
  const { copy } = useTenant();
  if (!schemes.length && !copy.help) return null;
  const applied = new Map(plan.localSubsidies.map((s) => [s.id, s.amount]));

  return (
    <div className="flex flex-col gap-4">
      {schemes.length > 0 && (
        <Card>
          <h2 className={questionClass}>Regelingen in jouw gemeente</h2>
          <ul className="mt-2">
            {schemes.map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line-soft py-3 first:border-t-0 text-sm">
                <div className="flex min-w-0 flex-col gap-0.5">
                  {s.url ? (
                    <a href={s.url} className="font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
                      {s.name}
                    </a>
                  ) : (
                    <strong className="font-semibold">{s.name}</strong>
                  )}
                  <span className={hintClass}>{s.description}</span>
                </div>
                <span className="font-semibold tabular-nums">
                  {s.kind === "loan" ? "Lening" : applied.has(s.id) ? `− ${euro(applied.get(s.id)!)}` : "Niet van toepassing"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {copy.help && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-brand p-6 text-brand-contrast">
          <div className="flex max-w-[52ch] flex-col gap-1">
            <h2 className="font-display text-lg font-semibold">{copy.help.title}</h2>
            <p className="text-sm opacity-90">{copy.help.text}</p>
          </div>
          <a
            href={copy.help.link.url}
            className="inline-flex h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-brand transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-contrast"
          >
            {copy.help.link.label}
          </a>
        </div>
      )}
    </div>
  );
}
