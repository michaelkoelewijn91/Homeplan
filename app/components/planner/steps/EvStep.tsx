import { Label, Switch } from "radix-ui";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { HomePlan, HomePlanInput } from "~/forms/home-plan";
import { usePlanModel } from "~/tenants/context";
import { euro, int } from "~/lib/format";
import { Card, hintClass, questionClass, RangeField, Segmented, Stat, StepHeading } from "../fields";

export function EvStep({ plan }: { plan: HomePlan }) {
  const { chargerCost } = usePlanModel();
  const { control } = useFormContext<HomePlanInput>();
  const ev = useWatch({ control, name: "ev" });

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Elektrisch rijden" title="Laad je auto thuis op.">
        Thuis laden is veel goedkoper dan bij een openbare laadpaal — en nog goedkoper met je eigen zonnestroom.
      </StepHeading>

      <Controller
        control={control}
        name="ev"
        render={({ field }) => (
          <Segmented label="Rijd je elektrisch?" value={field.value} onChange={field.onChange} yesLabel="Ja, of binnenkort" noLabel="Nee" />
        )}
      />

      {ev && (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8">
            <Controller
              control={control}
              name="km"
              render={({ field }) => (
                <RangeField label="Kilometers per jaar" value={field.value} display={int(field.value)} onChange={field.onChange} min={5000} max={40_000} step={1000} unit="km" />
              )}
            />
            <Controller
              control={control}
              name="home"
              render={({ field }) => (
                <RangeField label="Thuis geladen" value={field.value} onChange={field.onChange} min={0} max={100} step={10} unit="%" />
              )}
            />
          </div>

          <Controller
            control={control}
            name="smart"
            render={({ field }) => (
              <Card className="flex items-center justify-between gap-5">
                <Label.Root htmlFor="smart" className="flex flex-col gap-1">
                  <span className={questionClass}>Slim laden</span>
                  <span className={hintClass}>Laadt automatisch als de zon schijnt of de stroomprijs laag is.</span>
                </Label.Root>
                <Switch.Root
                  id="smart"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  className="relative h-8 w-[52px] flex-none rounded-full bg-line-strong transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:bg-brand"
                >
                  <Switch.Thumb className="block size-6 translate-x-1 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-6" />
                </Switch.Root>
              </Card>
            )}
          />

          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
            <Stat label="Verbruik auto per jaar" value={`${int(plan.evKwh)} kWh`} />
            <Stat label="Nu aan openbare laadpaal" value={euro(plan.evPublicCost)} />
            <Stat label="Laadpaal geïnstalleerd" value={`≈ ${euro(chargerCost)}`} />
          </div>
        </>
      )}
    </div>
  );
}
