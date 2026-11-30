import type { HomePlanInput } from "@sustainability/model";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { useFormat, useT } from "~/i18n/context";
import { AnimatedText } from "../AnimatedText";
import { Card, hintClass, MoneyInput, questionClass, RangeField, sliderDuration, StepHeading, Stepper } from "../fields";
import type { StepProps } from "./types";

export function HouseholdStep({ plan }: StepProps) {
  const { control, register, setValue, formState } = useFormContext<HomePlanInput>();
  const [elec, gas, pe, pg] = useWatch({ control, name: ["elec", "gas", "pe", "pg"] });
  const overridden = elec !== null || gas !== null;
  const t = useT();
  const h = t.household;
  const { euro, int } = useFormat();

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={h.eyebrow} title={h.title}>
        {h.intro}
      </StepHeading>

      <Controller
        control={control}
        name="persons"
        render={({ field }) => (
          <Stepper label={h.persons} value={field.value} onChange={field.onChange} min={1} max={8} decLabel={h.fewerPersons} incLabel={h.morePersons} />
        )}
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
        <Card className="flex flex-col gap-3">
          <Tag own={elec !== null} />
          <Controller
            control={control}
            name="elec"
            render={({ field }) => (
              <RangeField label={h.electricity} value={plan.elec} display={int(plan.elec)} onChange={field.onChange} min={800} max={9000} step={50} unit="kWh" large />
            )}
          />
          <AnimatedText value={h.atYourRate(euro(plan.elec * (Number.isFinite(pe) ? pe : 0)))} duration={sliderDuration} className={hintClass} />
        </Card>
        <Card className="flex flex-col gap-3">
          <Tag own={gas !== null} />
          <Controller
            control={control}
            name="gas"
            render={({ field }) => (
              <RangeField label={h.gas} value={plan.gas} display={int(plan.gas)} onChange={field.onChange} min={0} max={4000} step={10} unit="m³" large />
            )}
          />
          <AnimatedText value={h.atYourRate(euro(plan.gas * (Number.isFinite(pg) ? pg : 0)))} duration={sliderDuration} className={hintClass} />
        </Card>
      </div>

      {overridden && (
        <button
          type="button"
          onClick={() => {
            setValue("elec", null);
            setValue("gas", null);
          }}
          className="-mt-6 min-h-11 self-start text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink"
        >
          {h.reset}
        </button>
      )}

      <fieldset>
        <legend className={`${questionClass} mb-3.5`}>{h.rates}</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
          <MoneyInput label={h.electricityRate} labelClassName={`${hintClass} mb-2 block`} inputMode="decimal" step={0.01} error={formState.errors.pe?.message} {...register("pe", { valueAsNumber: true })} />
          <MoneyInput label={h.gasRate} labelClassName={`${hintClass} mb-2 block`} inputMode="decimal" step={0.01} error={formState.errors.pg?.message} {...register("pg", { valueAsNumber: true })} />
        </div>
        <p className={`${hintClass} mt-2.5`}>{h.ratesHint}</p>
      </fieldset>
    </div>
  );
}

function Tag({ own }: { own: boolean }) {
  const t = useT();
  return (
    <span className={`inline-flex h-6 w-fit items-center rounded-full px-2.5 text-xs font-semibold ${own ? "bg-ink text-accent" : "bg-brand-soft text-brand"}`}>
      {own ? t.household.own : t.household.estimated}
    </span>
  );
}
