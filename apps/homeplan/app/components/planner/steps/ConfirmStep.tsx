import { homeTypes, maxBuildYear, type HomePlanInput } from "@sustainability/homescan";
import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { useFormat, useLocalized, useT } from "~/i18n/context";
import { useTenant } from "~/tenants/context";
import { EnergyLabelPicker, LabelBadge } from "../EnergyLabelPicker";
import { BuildPeriodCard } from "../HouseFacts";
import { useFoundHome } from "../lookup-context";
import { hintClass, MoneyInput, OptionCards, RangeField, StepHeading } from "../fields";
import type { StepProps } from "./types";

export function ConfirmStep({ plan }: StepProps) {
  const { control, register, formState } = useFormContext<HomePlanInput>();
  const [type, year, area, label, woz] = useWatch({ control, name: ["type", "year", "area", "label", "woz"] });
  const { copy } = useTenant();
  const t = useT();
  const c = t.confirm;
  const l = useLocalized();
  const { euro, int, dateShort } = useFormat();
  const typeOptions = homeTypes.map((value) => ({ value, label: t.homeTypes[value].label, sub: t.homeTypes[value].sub }));
  const home = useFoundHome();
  const [wantsEdit, setWantsEdit] = useState(false);
  // Without a found home there is nothing to confirm, so the fields are open right away.
  const editing = wantsEdit || !home;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={c.eyebrow} title={home ? c.titleFound : c.titleManual}>
        {home ? c.introFound : c.introManual}
      </StepHeading>

      {home && (
        <dl className="divide-y divide-line-soft rounded-[20px] border border-line-soft">
          <Fact term={c.address} value={home.address} />
          <Fact term={c.type} value={t.homeTypes[type].label} />
          <Fact term={c.year} value={String(year)} />
          <Fact term={c.area} value={`${int(area)} m²`} />
          {Number.isFinite(woz) && <Fact term={c.woz} value={euro(woz)} />}
          <div className="flex items-center justify-between gap-4 px-5 py-3.5">
            <dt className="text-sm text-muted-strong">{label === "unknown" ? t.energyLabel.estimated : t.energyLabel.title}</dt>
            <dd className="flex items-center gap-3">
              {home.label && label === home.label && home.labelValidUntil && (
                <span className={hintClass}>{c.validUntil(dateShort(home.labelValidUntil))}</span>
              )}
              <LabelBadge label={plan.label} />
            </dd>
          </div>
        </dl>
      )}

      {home && (
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setWantsEdit((v) => !v)}
          className="-mt-4 min-h-11 self-start text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink"
        >
          {editing ? c.hide : c.change}
        </button>
      )}

      {editing && (
        <>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <OptionCards legend={c.typeQuestion} value={field.value} onChange={field.onChange} options={typeOptions} />
            )}
          />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8">
            <Controller
              control={control}
              name="year"
              render={({ field }) => (
                <RangeField label={c.year} value={field.value} onChange={field.onChange} min={1900} max={maxBuildYear()} step={1} scale={["1900", String(maxBuildYear())]} />
              )}
            />
            <Controller
              control={control}
              name="area"
              render={({ field }) => (
                <RangeField label={c.area} value={field.value} onChange={field.onChange} min={30} max={350} step={5} unit="m²" scale={["30 m²", "350 m²"]} />
              )}
            />
          </div>
          <div>
            <Controller
              control={control}
              name="label"
              render={({ field }) => <EnergyLabelPicker value={field.value} onChange={field.onChange} />}
            />
            {label === "unknown" && (
              <p className={`${hintClass} mt-3`}>
                {c.assumedLabel.before}
                <strong>{plan.label}</strong>
                {c.assumedLabel.after(year)}
              </p>
            )}
          </div>
          <MoneyInput
            label={c.woz}
            inputMode="numeric"
            step={5000}
            hint={l(copy.wozHint) || undefined}
            error={formState.errors.woz?.message}
            {...register("woz", { valueAsNumber: true })}
          />
        </>
      )}

      <BuildPeriodCard year={year} />
    </div>
  );
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <dt className="text-sm text-muted-strong">{term}</dt>
      <dd className="text-right text-[15px] font-semibold text-ink">{value}</dd>
    </div>
  );
}
