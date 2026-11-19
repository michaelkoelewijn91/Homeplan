import { Controller, useFormContext, useWatch } from "react-hook-form";

import { orientations, type HomePlan, type HomePlanInput } from "~/forms/home-plan";
import { usePlanModel } from "~/tenants/context";
import { decimal1, int, percent } from "~/lib/format";
import { OptionCards, Segmented, Stat, StepHeading, Stepper } from "../fields";

const orientOptions = Object.entries(orientations).map(([value, o]) => ({
  value: value as keyof typeof orientations,
  label: o.label,
  sub: o.sub,
}));

export function SolarStep({ plan }: { plan: HomePlan }) {
  const { calc } = usePlanModel();
  const { control } = useFormContext<HomePlanInput>();
  const solarOn = useWatch({ control, name: "solarOn" });

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Zonnepanelen" title="Wek je eigen stroom op.">
        Zonnepanelen zijn voor de meeste mensen de eerste stap. Vertel ons iets over je dak, dan stellen wij het juiste
        systeem samen.
      </StepHeading>

      <Controller
        control={control}
        name="solarOn"
        render={({ field }) => (
          <Segmented label="Zonnepanelen meenemen?" value={field.value} onChange={field.onChange} yesLabel="Ja, meenemen" noLabel="Nu niet" />
        )}
      />

      {solarOn && (
        <>
          <Controller
            control={control}
            name="orient"
            render={({ field }) => (
              <OptionCards legend="Op welke kant ligt je dak?" value={field.value} onChange={field.onChange} options={orientOptions} minWidth={160} />
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-8">
            <Controller
              control={control}
              name="panels"
              render={({ field }) => (
                <Stepper
                  label="Aantal panelen"
                  value={field.value}
                  onChange={field.onChange}
                  min={4}
                  max={40}
                  decLabel="Minder panelen"
                  incLabel="Meer panelen"
                  hint={`Panelen van ${int(calc.solar.panelKwp * 1000)} Wp · ${decimal1(plan.systemKwp)} kWp totaal`}
                />
              )}
            />
            <div className="grid flex-[1_1_320px] grid-cols-2 gap-3">
              <Stat label="Opwek per jaar" value={`${int(plan.production)} kWh`} />
              <Stat label="Dekt van je verbruik" value={percent(plan.coverage)} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
