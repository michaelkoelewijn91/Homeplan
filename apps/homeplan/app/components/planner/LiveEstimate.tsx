import type { HomePlan, StepId } from "@sustainability/model";

import { measureName } from "~/i18n/labels";
import { useFormat, useT } from "~/i18n/context";
import { AnimatedText } from "./AnimatedText";

export function LiveEstimate({ plan, stepId }: { plan: HomePlan; stepId: StepId }) {
  const t = useT();
  const { euro, int, percent, years } = useFormat();
  // Nothing to estimate until we know the home.
  if (stepId === "address" || stepId === "confirm" || stepId === "household") return null;
  if (stepId === "score") return <CurrentEstimate plan={plan} />;

  const l = t.liveEstimate;
  const tiles = [
    { label: l.netInvestment, value: euro(plan.netInvestment) },
    { label: l.payback, value: years(plan.paybackYears) },
    { label: l.co2, value: percent(plan.co2Reduction) },
    { label: l.gasLeft, value: `${int(plan.gasLeft)} m³` },
  ];

  return (
    <aside
      aria-label={l.title}
      className="flex max-w-full flex-col gap-7 rounded-[28px] bg-ink p-8 text-surface lg:col-start-2 lg:row-start-2 print:hidden"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-[0.12em] text-panel-muted uppercase">{l.title}</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-panel-muted">
          <span className="size-2 rounded-full bg-accent" />
          {l.live}
        </span>
      </div>

      <div aria-live="polite" className="flex flex-col gap-1.5">
        <span className="text-sm text-panel-muted">{l.savings}</span>
        <span className="font-display text-[56px] leading-none font-semibold tracking-[-0.02em] text-accent">
          <AnimatedText value={euro(plan.yearlySavings)} />
        </span>
        <AnimatedText value={t.common.perMonth(euro(plan.yearlySavings / 12))} className="text-sm text-panel-muted" />
      </div>

      <div className="flex flex-col gap-3.5">
        <Bar label={l.costNow} value={euro(plan.costNow)} ratio={1} color="bg-panel-bar" />
        <Bar label={l.costAfter} value={euro(plan.costAfter)} ratio={plan.afterRatio} color="bg-accent" />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-panel-line">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-1.5 bg-panel p-4">
            <dt className="text-xs text-panel-muted">{tile.label}</dt>
            <dd className="font-display text-xl font-semibold">
              <AnimatedText value={tile.value} />
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col">
        <span className="mb-2.5 text-[13px] text-panel-muted">{l.inPlan}</span>
        {plan.measures.length === 0 && (
          <p className="border-t border-panel-line py-3 text-sm text-panel-muted">{l.nothingChosen}</p>
        )}
        <ul>
          {plan.measures.map((m) => (
            <li key={m.key} className="flex items-center justify-between border-t border-panel-line py-3 text-sm">
              <span className="flex items-center gap-2.5">
                <span className="size-1.5 rounded-full bg-accent" />
                {measureName(t, m, plan)}
              </span>
              <span className={`font-semibold ${m.savings >= 0 ? "text-accent" : "text-danger-soft"}`}>
                <AnimatedText value={`${m.savings >= 0 ? "+ " : ""}${euro(m.savings)}`} />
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
  const t = useT();
  const { euro, int } = useFormat();
  const l = t.liveEstimate;
  const tiles = [
    { label: l.gas, value: `${int(plan.current.gas)} m³` },
    { label: l.electricity, value: `${int(plan.current.elec)} kWh` },
    { label: l.production, value: `${int(plan.current.production)} kWh` },
    { label: l.co2Emission, value: `${int(plan.current.co2)} kg` },
  ];
  return (
    <aside aria-label={l.currentLabel} className="flex max-w-full flex-col gap-7 rounded-[28px] bg-ink p-8 text-surface lg:col-start-2 lg:row-start-2 print:hidden">
      <span className="text-xs font-semibold tracking-[0.12em] text-panel-muted uppercase">{l.currentTitle}</span>
      <div aria-live="polite" className="flex flex-col gap-1.5">
        <span className="text-sm text-panel-muted">{l.energyCost}</span>
        <span className="font-display text-[56px] leading-none font-semibold tracking-[-0.02em] text-accent">
          <AnimatedText value={euro(plan.current.cost)} />
        </span>
        <AnimatedText value={t.common.perMonth(euro(plan.current.cost / 12))} className="text-sm text-panel-muted" />
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-panel-line">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-1.5 bg-panel p-4">
            <dt className="text-xs text-panel-muted">{tile.label}</dt>
            <dd className="font-display text-xl font-semibold">
              <AnimatedText value={tile.value} />
            </dd>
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
        <AnimatedText value={value} className="font-semibold" />
      </div>
      <div className="rounded-full bg-ink-hover">
        <div className={`h-3 rounded-full transition-[width] duration-700 ease-smooth motion-reduce:transition-none ${color}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
