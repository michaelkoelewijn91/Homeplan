import { Checkbox } from "radix-ui";
import { useState } from "react";
import { useFormContext } from "react-hook-form";

import { measureLabel } from "~/forms/building";
import type { HomePlan, HomePlanInput, MeasureKey } from "~/forms/home-plan";
import { euro, int, years } from "~/lib/format";
import { usePlanModel } from "~/tenants/context";
import { DetailDialog } from "../DetailDialog";
import { LabelBadge } from "../EnergyLabelPicker";
import { hintClass, Note, OptionCards, questionClass, StepHeading } from "../fields";
import { CheckIcon } from "../icons";
import { configurableMeasures, MeasureSettings } from "../MeasureSettings";
import type { StepProps } from "./types";

export function PackageStep({ plan }: StepProps) {
  const model = usePlanModel();
  const { setValue } = useFormContext<HomePlanInput>();
  const [settings, setSettings] = useState<MeasureKey | null>(null);
  const { active, recommended, required, optional, selected, batteryPossible, lowTempPossible, solarBoilerPossible } = plan.selection;
  const blockedBy: Partial<Record<MeasureKey, string>> = {
    ...(!batteryPossible && { battery: "Kies eerst zonnepanelen" }),
    ...(!lowTempPossible && { lowTemp: "Kies eerst een warmtepomp" }),
    ...(!solarBoilerPossible && { solarBoiler: "Levert weinig op naast een volledige warmtepomp" }),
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
      <StepHeading eyebrow="Jouw verbeterpakket" title={active.name}>
        {active.description}
      </StepHeading>

      {model.packages.length > 1 && (
        <OptionCards
          legend="Kies een pakket"
          value={active.id}
          onChange={(id) => {
            setValue("packageId", id, set);
            setValue("selectedMeasures", null, set);
          }}
          options={model.packages.map((p) => ({ value: p.id, label: p.name, sub: p.id === recommended.id ? "Past het best bij je woning" : undefined }))}
          minWidth={220}
          large
        />
      )}

      {required.length > 0 && (
        <section>
          <h2 className={`${questionClass} mb-3.5`}>Zeker doen</h2>
          <ul className="flex flex-col gap-3">{required.map(row)}</ul>
        </section>
      )}
      {optional.length > 0 && (
        <section>
          <h2 className={`${questionClass} mb-3.5`}>Optioneel</h2>
          <ul className="flex flex-col gap-3">{optional.map(row)}</ul>
        </section>
      )}
      {required.length === 0 && optional.length === 0 && (
        <Note>Je woning voldoet al aan dit pakket. Kies een ander pakket of bekijk de vervolgstappen.</Note>
      )}

      <section className="rounded-[20px] bg-surface p-6">
        <h2 className={`${questionClass} mb-3`}>Indicatie van de kosten</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <Amount term="Subtotaal" value={euro(plan.investment)} />
          {plan.subsidy > 0 && <Amount term="Af: indicatie ISDE-subsidie" value={`− ${euro(plan.subsidy)}`} />}
          {plan.localSubsidy > 0 && <Amount term="Af: gemeentelijke subsidie" value={`− ${euro(plan.localSubsidy)}`} />}
          <div className="mt-1 flex justify-between border-t border-line pt-3 text-base font-semibold">
            <dt>Totaal</dt>
            <dd className="tabular-nums">{euro(plan.netInvestment)}</dd>
          </div>
        </dl>
      </section>

      <Comparison plan={plan} />

      <p className={hintClass}>
        Indicatieve schatting op basis van gemiddelde prijzen en tarieven voor 2026. Werkelijke kosten en besparing hangen
        af van je woning en de offertes van vakmensen.
      </p>

      <DetailDialog open={!!settings} onOpenChange={(v) => !v && setSettings(null)} title={settings ? measureLabel(settings, plan.variants).name : ""}>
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
  const row = plan.measures.find((m) => m.key === measure);
  const info = measureLabel(measure, plan.variants);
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
        <span className="text-[15px] font-semibold text-ink">{row?.name ?? info.name}</span>
        <span className={hintClass}>{blockedBy ?? row?.detail ?? info.sub}</span>
        {onSettings && checked && (
          <button type="button" onClick={onSettings} className="mt-1 min-h-8 self-start text-[13px] font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
            Instellen
          </button>
        )}
      </label>
      <span className="flex flex-col items-end gap-0.5 text-right">
        <span className="text-[15px] font-semibold tabular-nums">{euro(price)}</span>
        {row && row.savings > 0 && <span className="text-[13px] font-medium text-brand">{euro(row.savings)} per jaar</span>}
      </span>
    </li>
  );
}

function Amount({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-strong">{term}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function Comparison({ plan }: { plan: HomePlan }) {
  const rows = [
    ["Energiekosten", euro(plan.costNow), euro(plan.costAfter)],
    ["Gas", `${int(plan.current.gas)} m³`, `${int(plan.after.gas)} m³`],
    ["Stroom", `${int(plan.current.elec)} kWh`, `${int(plan.after.elec)} kWh`],
    ["Opwek", `${int(plan.current.production)} kWh`, `${int(plan.after.production)} kWh`],
    ["CO₂", `${int(plan.current.co2)} kg`, `${int(plan.after.co2)} kg`],
  ];
  return (
    <section>
      <h2 className={`${questionClass} mb-3.5`}>Zo scoort je woning na dit pakket</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            <th className="py-2 text-left font-semibold">Per jaar</th>
            <th className="py-2 text-right font-semibold">Nu</th>
            <th className="py-2 text-right font-semibold">Straks</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line-soft">
            <th scope="row" className="py-3 text-left font-medium">Geschat label</th>
            <td className="py-3 text-right"><LabelBadge label={plan.label} /></td>
            <td className="py-3 text-right"><LabelBadge label={plan.labelAfter} /></td>
          </tr>
          {rows.map(([name, now, later]) => (
            <tr key={name} className="border-t border-line-soft">
              <th scope="row" className="py-3 text-left font-medium">{name}</th>
              <td className="py-3 text-right tabular-nums">{now}</td>
              <td className="py-3 text-right font-semibold tabular-nums">{later}</td>
            </tr>
          ))}
          <tr className="border-t border-line-soft">
            <th scope="row" className="py-3 text-left font-medium">Terugverdientijd</th>
            <td className="py-3 text-right text-muted">—</td>
            <td className="py-3 text-right font-semibold tabular-nums">{years(plan.paybackYears)}</td>
          </tr>
        </tbody>
      </table>
      {plan.evKwh > 0 && <p className={`${hintClass} mt-2`}>Energiekosten zijn inclusief het laden van je auto.</p>}
    </section>
  );
}
