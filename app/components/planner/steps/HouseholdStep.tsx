import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { HomePlanInput } from "~/forms/home-plan";
import { euro, int } from "~/lib/format";
import { Card, hintClass, MoneyInput, questionClass, RangeField, StepHeading, Stepper } from "../fields";
import type { StepProps } from "./types";

export function HouseholdStep({ plan }: StepProps) {
  const { control, register, setValue, formState } = useFormContext<HomePlanInput>();
  const [elec, gas, pe, pg] = useWatch({ control, name: ["elec", "gas", "pe", "pg"] });
  const overridden = elec !== null || gas !== null;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Jouw huishouden" title="Wie woont er?">
        Het aantal bewoners bepaalt een groot deel van je stroom en warm water. Heb je je jaarafrekening bij de hand? Dan
        kun je ook je echte verbruik invullen.
      </StepHeading>

      <Controller
        control={control}
        name="persons"
        render={({ field }) => (
          <Stepper label="Aantal bewoners" value={field.value} onChange={field.onChange} min={1} max={8} decLabel="Minder bewoners" incLabel="Meer bewoners" />
        )}
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
        <Card className="flex flex-col gap-3">
          <Tag own={elec !== null} />
          <Controller
            control={control}
            name="elec"
            render={({ field }) => (
              <RangeField label="Stroom per jaar" value={plan.elec} display={int(plan.elec)} onChange={field.onChange} min={800} max={9000} step={50} unit="kWh" large />
            )}
          />
          <p className={hintClass}>≈ {euro(plan.elec * (Number.isFinite(pe) ? pe : 0))} per jaar tegen jouw tarief</p>
        </Card>
        <Card className="flex flex-col gap-3">
          <Tag own={gas !== null} />
          <Controller
            control={control}
            name="gas"
            render={({ field }) => (
              <RangeField label="Gas per jaar" value={plan.gas} display={int(plan.gas)} onChange={field.onChange} min={0} max={4000} step={10} unit="m³" large />
            )}
          />
          <p className={hintClass}>≈ {euro(plan.gas * (Number.isFinite(pg) ? pg : 0))} per jaar tegen jouw tarief</p>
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
          Terug naar onze schatting
        </button>
      )}

      <fieldset>
        <legend className={`${questionClass} mb-3.5`}>Je energietarieven</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
          <MoneyInput label="Stroom, per kWh" labelClassName={`${hintClass} mb-2 block`} inputMode="decimal" step={0.01} error={formState.errors.pe?.message} {...register("pe", { valueAsNumber: true })} />
          <MoneyInput label="Gas, per m³" labelClassName={`${hintClass} mb-2 block`} inputMode="decimal" step={0.01} error={formState.errors.pg?.message} {...register("pg", { valueAsNumber: true })} />
        </div>
        <p className={`${hintClass} mt-2.5`}>Inclusief belastingen. Vooraf ingevuld met gangbare variabele tarieven voor 2026.</p>
      </fieldset>
    </div>
  );
}

function Tag({ own }: { own: boolean }) {
  return (
    <span className={`inline-flex h-6 w-fit items-center rounded-full px-2.5 text-xs font-semibold ${own ? "bg-ink text-accent" : "bg-brand-soft text-brand"}`}>
      {own ? "Jouw waarde" : "Geschat"}
    </span>
  );
}
