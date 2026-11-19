import type { HomePlan } from "~/forms/home-plan";
import { euro, int, percent, years } from "~/lib/format";

export function LiveEstimate({ plan }: { plan: HomePlan }) {
  const tiles = [
    { label: "Netto investering", value: euro(plan.netInvestment) },
    { label: "Terugverdientijd", value: years(plan.paybackYears) },
    { label: "Minder CO₂", value: percent(plan.co2Reduction) },
    { label: "Resterend gas", value: `${int(plan.gasLeft)} m³` },
  ];

  return (
    <aside
      aria-label="Live schatting"
      className="flex max-w-full flex-col gap-7 lg:col-start-2 lg:row-start-2 rounded-[28px] bg-ink p-8 text-sand"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-[0.12em] text-[#B9C2BB] uppercase">Live schatting</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-[#B9C2BB]">
          <span className="size-2 rounded-full bg-lime" />
          Rekent direct mee
        </span>
      </div>

      <div aria-live="polite" className="flex flex-col gap-1.5">
        <span className="text-sm text-[#B9C2BB]">Besparing per jaar</span>
        <span className="font-display text-[56px] leading-none font-semibold tracking-[-0.02em] text-lime">
          {euro(plan.yearlySavings)}
        </span>
        <span className="text-sm text-[#B9C2BB]">{euro(plan.yearlySavings / 12)} per maand</span>
      </div>

      <div className="flex flex-col gap-3.5">
        <Bar label="Energiekosten nu" value={euro(plan.costNow)} ratio={1} color="bg-[#6F7D74]" />
        <Bar label="Na verduurzaming" value={euro(plan.costAfter)} ratio={plan.afterRatio} color="bg-lime" />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[#2E3D35]">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-1.5 bg-[#1B2821] p-4">
            <dt className="text-xs text-[#B9C2BB]">{tile.label}</dt>
            <dd className="font-display text-xl font-semibold">{tile.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col">
        <span className="mb-2.5 text-[13px] text-[#B9C2BB]">In je plan</span>
        {plan.measures.length === 0 && (
          <p className="border-t border-[#2E3D35] py-3 text-sm text-[#B9C2BB]">Nog niets gekozen</p>
        )}
        <ul>
          {plan.measures.map((m) => (
            <li key={m.key} className="flex items-center justify-between border-t border-[#2E3D35] py-3 text-sm">
              <span className="flex items-center gap-2.5">
                <span className="size-1.5 rounded-full bg-lime" />
                {m.name}
              </span>
              <span className={`font-semibold ${m.savings >= 0 ? "text-lime" : "text-[#F4B09A]"}`}>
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

function Bar({ label, value, ratio, color }: { label: string; value: string; ratio: number; color: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between text-[13px]">
        <span className="text-[#B9C2BB]">{label}</span>
        <span className="font-semibold">{value}</span>
      </div>
      <div className="rounded-full bg-[#26342C]">
        <div className={`h-3 rounded-full transition-[width] duration-300 ${color}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
