import { Controller, useFormContext, useWatch } from "react-hook-form";

import { heatPumps, type HomePlan, type HomePlanInput } from "~/forms/home-plan";
import { euro, int } from "~/lib/format";
import { Note, OptionCards, Stat, StepHeading } from "../fields";

const options = Object.entries(heatPumps).map(([value, h]) => ({
  value: value as keyof typeof heatPumps,
  label: h.label,
  sub: h.sub,
  price: h.cost === 0 ? euro(0) : `≈ ${euro(h.cost)} vóór subsidie`,
}));

export function HeatPumpStep({ plan }: { plan: HomePlan }) {
  const { control } = useFormContext<HomePlanInput>();
  const hp = useWatch({ control, name: "hp" });
  const poorLabel = ["E", "F", "G"].includes(plan.label);

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Warmtepomp" title="Verwarm je huis met minder gas.">
        Verwarming is meestal het grootste deel van de energierekening. Een warmtepomp verplaatst warmte in plaats van
        gas te verbranden — zo’n vier keer zo efficiënt.
      </StepHeading>

      <Controller
        control={control}
        name="hp"
        render={({ field }) => (
          <OptionCards legend="Welke optie past bij jou?" value={field.value} onChange={field.onChange} options={options} minWidth={220} large />
        )}
      />

      {hp === "full" && poorLabel && (
        <Note kind="warning">
          Met label {plan.label} kan een volledig elektrische warmtepomp het op koude dagen zwaar krijgen. Eerst isoleren
          — of beginnen met een hybride — is meestal de slimste volgorde.
        </Note>
      )}

      {hp !== "none" && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <Stat label="Gasbesparing per jaar" value={`${int(plan.gasSaved)} m³`} />
          <Stat label="Extra stroom" value={`${int(plan.heatPumpKwh)} kWh`} />
          <Stat label="Geschatte ISDE-subsidie" value={euro(plan.subsidy)} />
        </div>
      )}
    </div>
  );
}
