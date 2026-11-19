import { calc } from "~/config/calculation";
import type { HomePlan } from "~/forms/home-plan";
import { euro, euroCents, percent, years } from "~/lib/format";
import { hintClass, Stat, StepHeading } from "../fields";

const row = "grid grid-cols-[1.4fr_1fr_1fr] items-center gap-4 border-t border-[#ECEAE4] py-4 text-sm text-ink sm:grid-cols-[1.4fr_1fr_1fr_1fr]";
const num = "text-right tabular-nums";

export function OverviewStep({ plan }: { plan: HomePlan }) {
  return (
    <div className="flex flex-col gap-10">
      <StepHeading
        eyebrow="Jouw plan"
        title={
          <>
            Je kunt <span className="text-forest">{euro(plan.yearlySavings)}</span> per jaar besparen.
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
                <td className={`${num} font-semibold text-forest`}>{euro(m.savings)}</td>
                <td className={`${num} hidden sm:block`}>{euro(m.investment)}</td>
                <td className={num}>{years(m.payback)}</td>
              </tr>
            ))}
            <tr className={`${row} font-semibold`}>
              <td>Totaal</td>
              <td className={`${num} text-forest`}>{euro(plan.yearlySavings)}</td>
              <td className={`${num} hidden sm:block`}>{euro(plan.netInvestment)}</td>
              <td className={num}>{years(plan.paybackYears)}</td>
            </tr>
          </tbody>
        </table>
        <p className={`${hintClass} mt-2`}>
          Investering vóór subsidie: {euro(plan.investment)} · Geschatte subsidie: {euro(plan.subsidy)}
          {plan.wozShare !== null && <> · {percent(plan.wozShare)} van je WOZ-waarde</>}.
        </p>
      </div>

      <p className={hintClass}>
        Indicatieve schatting op basis van gangbare opbrengsten, prijzen en tarieven voor 2026; teruglevering na de
        salderingsregeling rekenen we tegen {euroCents(calc.energy.feedInTariff)}/kWh. Werkelijke resultaten hangen af van je woning en de offertes van
        installateurs.
      </p>
    </div>
  );
}
