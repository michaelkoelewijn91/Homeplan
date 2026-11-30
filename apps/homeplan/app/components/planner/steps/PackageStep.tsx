import type { HomePlan, HomePlanInput, MeasureKey } from "@sustainability/model";
import { Checkbox } from "radix-ui";
import { useState } from "react";
import { useFormContext } from "react-hook-form";

import { useFormat, useLocalized, useT } from "~/i18n/context";
import { measureDetail, measureLabel, measureName } from "~/i18n/labels";
import { usePlanModel } from "~/tenants/context";
import { AnimatedText, SwapIn } from "../AnimatedText";
import { DetailDialog } from "../DetailDialog";
import { LabelBadge } from "../EnergyLabelPicker";
import { hintClass, Note, OptionCards, questionClass, statCardClass, StepHeading } from "../fields";
import { CheckIcon } from "../icons";
import { configurableMeasures, MeasureSettings } from "../MeasureSettings";
import type { StepProps } from "./types";

export function PackageStep({ plan }: StepProps) {
  const model = usePlanModel();
  const t = useT();
  const p = t.package;
  const l = useLocalized();
  const { euro } = useFormat();
  const { setValue } = useFormContext<HomePlanInput>();
  const [settings, setSettings] = useState<MeasureKey | null>(null);
  const { active, recommended, required, optional, selected, batteryPossible, lowTempPossible, solarBoilerPossible } = plan.selection;
  const blockedBy: Partial<Record<MeasureKey, string>> = {
    ...(!batteryPossible && { battery: p.blocked.battery }),
    ...(!lowTempPossible && { lowTemp: p.blocked.lowTemp }),
    ...(!solarBoilerPossible && { solarBoiler: p.blocked.solarBoiler }),
  };

  const set = { shouldDirty: true, shouldValidate: true } as const;
  const toggle = (key: MeasureKey, on: boolean) =>
    setValue("selectedMeasures", on ? [...selected, key] : selected.filter((k) => k !== key), set);

  /** Purchase cost if this measure were ticked, so unticked rows can show a price too. */
  const priceOf = (key: MeasureKey) => {
    const row = plan.measures.find((m) => m.key === key);
    if (row) return row.purchase;
    const withIt = new Set<MeasureKey>([...selected, key]);
    if (key === "battery") withIt.add("solar");
    if (key === "lowTemp") withIt.add("hp");
    if (key === "solarBoiler") withIt.delete("hp");
    const preview = model.calculatePlan({ ...plan.input, selectedMeasures: [...withIt] });
    return preview.measures.find((m) => m.key === key)?.purchase ?? 0;
  };

  const row = (key: MeasureKey) => (
    <MeasureRow
      key={key}
      measure={key}
      plan={plan}
      price={priceOf(key)}
      checked={selected.includes(key)}
      blockedBy={blockedBy[key]}
      onToggle={(on) => toggle(key, on)}
      onSettings={configurableMeasures.includes(key) ? () => setSettings(key) : undefined}
    />
  );

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={p.eyebrow} title={l(active.name)}>
        {l(active.description)}
      </StepHeading>

      {model.packages.length > 1 && (
        <OptionCards
          legend={p.choose}
          value={active.id}
          onChange={(id) => {
            setValue("packageId", id, set);
            setValue("selectedMeasures", null, set);
          }}
          options={model.packages.map((pkg) => ({ value: pkg.id, label: l(pkg.name), sub: pkg.id === recommended.id ? p.bestFit : undefined }))}
          minWidth={220}
          large
        />
      )}

      {required.length > 0 && (
        <section>
          <h2 className={`${questionClass} mb-3.5`}>{p.required}</h2>
          <ul className="flex flex-col gap-3">{required.map(row)}</ul>
        </section>
      )}
      {optional.length > 0 && (
        <section>
          <h2 className={`${questionClass} mb-3.5`}>{p.optional}</h2>
          <ul className="flex flex-col gap-3">{optional.map(row)}</ul>
        </section>
      )}
      {required.length === 0 && optional.length === 0 && (
        <Note>{p.nothingLeft}</Note>
      )}

      <section className={`${statCardClass} bg-brand-soft p-6`}>
        <h2 className={`${questionClass} mb-3`}>{p.costs}</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <Amount term={p.subtotal} value={euro(plan.investment)} />
          {plan.subsidy > 0 && <Amount term={p.isde} value={`− ${euro(plan.subsidy)}`} />}
          {plan.localSubsidy > 0 && <Amount term={p.localSubsidy} value={`− ${euro(plan.localSubsidy)}`} />}
          <div className="mt-1 flex justify-between border-t border-brand/20 pt-3 text-base font-semibold text-brand">
            <dt>{p.total}</dt>
            <dd>
              <AnimatedText value={euro(plan.netInvestment)} />
            </dd>
          </div>
        </dl>
      </section>

      <Comparison plan={plan} />

      <p className={hintClass}>{p.disclaimer}</p>

      <DetailDialog open={!!settings} onOpenChange={(v) => !v && setSettings(null)} title={settings ? measureLabel(t, settings, plan.variants).name : ""}>
        {settings && <MeasureSettings measure={settings} plan={plan} />}
      </DetailDialog>
    </div>
  );
}

function MeasureRow({
  measure,
  plan,
  price,
  checked,
  blockedBy,
  onToggle,
  onSettings,
}: {
  measure: MeasureKey;
  plan: HomePlan;
  price: number;
  checked: boolean;
  /** Why this measure can't be ticked right now. */
  blockedBy?: string;
  onToggle: (on: boolean) => void;
  onSettings?: () => void;
}) {
  const { calc } = usePlanModel();
  const t = useT();
  const f = useFormat();
  const row = plan.measures.find((m) => m.key === measure);
  const info = measureLabel(t, measure, plan.variants);
  const id = `measure-${measure}`;
  const disabled = !!blockedBy;
  return (
    <li className={`flex items-center gap-4 rounded-2xl border-[1.5px] bg-white px-[18px] py-3.5 ${checked ? "border-ink" : "border-line"} ${disabled ? "opacity-60" : ""}`}>
      <Checkbox.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onToggle(v === true)}
        className="grid size-7 flex-none place-items-center rounded-lg border-[1.5px] border-line-strong bg-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-brand-contrast"
      >
        <Checkbox.Indicator>
          <CheckIcon size={16} />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5">
        <span className="text-[15px] font-semibold text-ink">{row ? measureName(t, row, plan) : info.name}</span>
        <span className={hintClass}>{blockedBy ?? (row ? measureDetail(t, f, row, plan, calc) : info.sub)}</span>
        {onSettings && checked && (
          <button type="button" onClick={onSettings} className="mt-1 min-h-8 self-start text-[13px] font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
            {t.package.configure}
          </button>
        )}
      </label>
      <span className="flex flex-col items-end gap-0.5 text-right">
        <span className="text-[15px] font-semibold tabular-nums">{f.euro(price)}</span>
        {row && row.savings > 0 && <span className="text-[13px] font-medium text-brand">{t.package.savingsPerYear(f.euro(row.savings))}</span>}
      </span>
    </li>
  );
}

function Amount({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-strong">{term}</dt>
      <dd className="font-medium">
        <AnimatedText value={value} />
      </dd>
    </div>
  );
}

function Comparison({ plan }: { plan: HomePlan }) {
  const c = useT().package.comparison;
  const { euro, int, years } = useFormat();
  const rows = [
    [c.energyCost, euro(plan.costNow), euro(plan.costAfter)],
    [c.gas, `${int(plan.current.gas)} m³`, `${int(plan.after.gas)} m³`],
    [c.electricity, `${int(plan.current.elec)} kWh`, `${int(plan.after.elec)} kWh`],
    [c.production, `${int(plan.current.production)} kWh`, `${int(plan.after.production)} kWh`],
    [c.co2, `${int(plan.current.co2)} kg`, `${int(plan.after.co2)} kg`],
  ];
  return (
    <section>
      <h2 className={`${questionClass} mb-3.5`}>{c.title}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            <th className="py-2 text-left font-semibold">{c.perYear}</th>
            <th className="py-2 text-right font-semibold">{c.now}</th>
            <th className="py-2 text-right font-semibold">{c.later}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line-soft">
            <th scope="row" className="py-3 text-left font-medium">{c.label}</th>
            <td className="py-3 text-right"><LabelBadge label={plan.label} /></td>
            <td className="py-3 text-right"><SwapIn watch={plan.labelAfter}><LabelBadge label={plan.labelAfter} /></SwapIn></td>
          </tr>
          <tr className="border-t border-line-soft">
            <th scope="row" className="py-3 text-left font-medium">{c.ep2}</th>
            <td className="py-3 text-right tabular-nums">{int(plan.ep2Now)} kWh/m²</td>
            <td className="py-3 text-right font-semibold"><AnimatedText value={`${int(plan.ep2After)} kWh/m²`} /></td>
          </tr>
          {rows.map(([name, now, later]) => (
            <tr key={name} className="border-t border-line-soft">
              <th scope="row" className="py-3 text-left font-medium">{name}</th>
              <td className="py-3 text-right tabular-nums">{now}</td>
              <td className="py-3 text-right font-semibold"><AnimatedText value={later} /></td>
            </tr>
          ))}
          <tr className="border-t border-line-soft">
            <th scope="row" className="py-3 text-left font-medium">{c.payback}</th>
            <td className="py-3 text-right text-muted">—</td>
            <td className="py-3 text-right font-semibold"><AnimatedText value={years(plan.paybackYears)} /></td>
          </tr>
        </tbody>
      </table>
      <p className={`${hintClass} mt-2`}>{c.ep2Hint(plan.ep2Registered)}</p>
      {plan.evKwh > 0 && <p className={`${hintClass} mt-2`}>{c.includesCar}</p>}
    </section>
  );
}
