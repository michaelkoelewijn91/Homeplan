import type { HomePlan, StepId } from "~/forms/home-plan";
import { euro, int, percent, years } from "~/lib/format";

export function LiveEstimate({ plan, stepId }: { plan: HomePlan; stepId: StepId }) {
  // Nothing to estimate until we know the home.
  if (stepId === "address" || stepId === "confirm" || stepId === "household") return null;
  if (stepId === "score") return <CurrentEstimate plan={plan} />;

  const tiles = [
    { label: "Netto investering", value: euro(plan.netInvestment) },
    { label: "Terugverdientijd", value: years(plan.paybackYears) },
    { label: "Minder CO₂", value: percent(plan.co2Reduction) },
    { label: "Resterend gas", value: `${int(plan.gasLeft)} m³` },
  ];

  return (
    <aside
      aria-label="Live schatting"
      className="flex max-w-full flex-col gap-7 rounded-[28px] bg-ink p-8 text-surface lg:col-start-2 lg:row-start-2 print:hidden"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-[0.12em] text-panel-muted uppercase">Live schatting</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-panel-muted">
          <span className="size-2 rounded-full bg-accent" />
          Rekent direct mee
        </span>
      </div>

      <div aria-live="polite" className="flex flex-col gap-1.5">
        <span className="text-sm text-panel-muted">Besparing per jaar</span>
        <span className="font-display text-[56px] leading-none font-semibold tracking-[-0.02em] text-accent">
          {euro(plan.yearlySavings)}
        </span>
        <span className="text-sm text-panel-muted">{euro(plan.yearlySavings / 12)} per maand</span>
      </div>

      <div className="flex flex-col gap-3.5">
        <Bar label="Energiekosten nu" value={euro(plan.costNow)} ratio={1} color="bg-panel-bar" />
        <Bar label="Na verduurzaming" value={euro(plan.costAfter)} ratio={plan.afterRatio} color="bg-accent" />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-panel-line">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-1.5 bg-panel p-4">
            <dt className="text-xs text-panel-muted">{tile.label}</dt>
            <dd className="font-display text-xl font-semibold">{tile.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col">
        <span className="mb-2.5 text-[13px] text-panel-muted">In je plan</span>
        {plan.measures.length === 0 && (
          <p className="border-t border-panel-line py-3 text-sm text-panel-muted">Nog niets gekozen</p>
        )}
        <ul>
          {plan.measures.map((m) => (
            <li key={m.key} className="flex items-center justify-between border-t border-panel-line py-3 text-sm">
              <span className="flex items-center gap-2.5">
                <span className="size-1.5 rounded-full bg-accent" />
                {m.name}
              </span>
              <span className={`font-semibold ${m.savings >= 0 ? "text-accent" : "text-danger-soft"}`}>
                {m.savings >= 0 ? "+ " : ""}
                {euro(m.savings)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/** The home as it is now, before choosing a package. */
function CurrentEstimate({ plan }: { plan: HomePlan }) {
  const tiles = [
    { label: "Gas per jaar", value: `${int(plan.current.gas)} m³` },
    { label: "Stroom per jaar", value: `${int(plan.current.elec)} kWh` },
    { label: "Opwek", value: `${int(plan.current.production)} kWh` },
    { label: "CO₂-uitstoot", value: `${int(plan.current.co2)} kg` },
  ];
  return (
    <aside aria-label="Huidige situatie" className="flex max-w-full flex-col gap-7 rounded-[28px] bg-ink p-8 text-surface lg:col-start-2 lg:row-start-2 print:hidden">
      <span className="text-xs font-semibold tracking-[0.12em] text-panel-muted uppercase">Jouw woning nu</span>
      <div aria-live="polite" className="flex flex-col gap-1.5">
        <span className="text-sm text-panel-muted">Energiekosten per jaar</span>
        <span className="font-display text-[56px] leading-none font-semibold tracking-[-0.02em] text-accent">{euro(plan.current.cost)}</span>
        <span className="text-sm text-panel-muted">{euro(plan.current.cost / 12)} per maand</span>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-panel-line">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-1.5 bg-panel p-4">
            <dt className="text-xs text-panel-muted">{tile.label}</dt>
            <dd className="font-display text-xl font-semibold">{tile.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

function Bar({ label, value, ratio, color }: { label: string; value: string; ratio: number; color: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between text-[13px]">
        <span className="text-panel-muted">{label}</span>
        <span className="font-semibold">{value}</span>
      </div>
      <div className="rounded-full bg-ink-hover">
        <div className={`h-3 rounded-full transition-[width] duration-300 ${color}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
