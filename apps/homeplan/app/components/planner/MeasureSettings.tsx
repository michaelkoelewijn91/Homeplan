import {
  measureVariants,
  variantMeasures,
  batterySizes,
  orientations,
  type VariantMeasure,
  type HomePlan,
  type HomePlanInput,
  type MeasureKey,
} from "@sustainability/model";
import { Label, Switch } from "radix-ui";
import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { useFormat, useT } from "~/i18n/context";
import { maxPanelsFor } from "~/lib/roof";
import { usePlanModel } from "~/tenants/context";
import { Card, hintClass, Note, OptionCards, questionClass, RangeField, Stat, Stepper } from "./fields";
import { CarIcon, PercentIcon, PlugIcon, SunIcon } from "./icons";
import { RoofFacts } from "./HouseFacts";
import { useFoundHome } from "./lookup-context";

export const configurableMeasures: readonly MeasureKey[] = [...variantMeasures, "solar", "battery", "hp", "ev"];

const minPanels = 4;
const maxPanels = 40;

/** The settings of an energy measure, shown in its detail dialog. */
export function MeasureSettings({ measure, plan }: { measure: MeasureKey; plan: HomePlan }) {
  switch (measure) {
    case "solar":
      return <SolarSettings plan={plan} />;
    case "battery":
      return <BatterySettings plan={plan} />;
    case "hp":
      return <HeatPumpSettings plan={plan} />;
    case "ev":
      return <EvSettings plan={plan} />;
    case "facade":
    case "floor":
    case "flatRoof":
    case "pitchedRoof":
    case "glazing":
    case "ventilation":
      return <VariantSettings measure={measure} plan={plan} />;
    default:
      return null;
  }
}

/** Choice of how a measure is carried out, with the purchase price of each option. */
function VariantSettings({ measure, plan }: { measure: VariantMeasure; plan: HomePlan }) {
  const model = usePlanModel();
  const t = useT();
  const { euro } = useFormat();
  const { setValue } = useFormContext<HomePlanInput>();
  const variantsOf = (variant: string) => ({ ...plan.input.measureVariants, [measure]: variant }) as HomePlanInput["measureVariants"];
  const priceOf = (variant: string) => {
    const selectedMeasures = [...new Set<MeasureKey>([...plan.selection.selected, measure])];
    const preview = model.calculatePlan({ ...plan.input, selectedMeasures, measureVariants: variantsOf(variant) });
    return preview.measures.find((m) => m.key === measure)?.purchase ?? 0;
  };
  const labels = t.measureVariants[measure] as Record<string, { name: string; sub: string }>;
  const options = (measureVariants[measure] as readonly string[])
    .filter((value) => plan.hasCavity || measure !== "facade" || value !== "cavity")
    .map((value) => ({ value, label: labels[value].name, sub: labels[value].sub, price: `≈ ${euro(priceOf(value))}` }));

  return (
    <OptionCards
      legend={t.settings.chooseVariant}
      value={plan.variants[measure]}
      onChange={(value) => setValue("measureVariants", variantsOf(value), { shouldDirty: true, shouldValidate: true })}
      options={options}
      minWidth={220}
      large
    />
  );
}

function SolarSettings({ plan }: { plan: HomePlan }) {
  const { calc } = usePlanModel();
  const t = useT();
  const s = t.settings;
  const { decimal1, int, percent } = useFormat();
  const { control, setValue } = useFormContext<HomePlanInput>();
  const panels = useWatch({ control, name: "panels" });
  const orientOptions = orientations.map((value) => ({ value, ...t.orientations[value] }));
  const home = useFoundHome();

  // The roof estimate from the lookup caps the panel count; below the minimum of 4 it says too little to go by.
  const roofPanels = home?.solar ? maxPanelsFor(home.solar, calc.solar) : 0;
  const roofMax = roofPanels >= minPanels ? Math.min(roofPanels, maxPanels) : null;
  const max = roofMax ?? maxPanels;

  useEffect(() => {
    if (panels > max) setValue("panels", max, { shouldValidate: true, shouldDirty: true });
  }, [panels, max, setValue]);

  return (
    <div className="flex flex-col gap-6">
      {home && <RoofFacts result={home} />}
      <Controller
        control={control}
        name="orient"
        render={({ field }) => (
          <OptionCards legend={s.roofSide} value={field.value} onChange={field.onChange} options={orientOptions} minWidth={150} />
        )}
      />
      <Controller
        control={control}
        name="panels"
        render={({ field }) => (
          <Stepper
            label={s.panels}
            value={field.value}
            onChange={field.onChange}
            min={minPanels}
            max={max}
            decLabel={s.fewerPanels}
            incLabel={s.morePanels}
            hint={s.panelsHint(int(calc.solar.panelKwp * 1000), decimal1(plan.systemKwp), roofMax)}
          />
        )}
      />
      <div className="grid grid-cols-2 gap-3">
        <Stat icon={SunIcon} label={s.yieldPerYear} value={`${int(plan.systemKwp * calc.solar.yieldPerKwp[plan.input.orient])} kWh`} />
        <Stat icon={PercentIcon} label={s.coverage} value={percent(plan.coverage)} />
      </div>
    </div>
  );
}

function BatterySettings({ plan }: { plan: HomePlan }) {
  const { batteryCost } = usePlanModel();
  const t = useT();
  const s = t.settings;
  const { euro } = useFormat();
  const { control } = useFormContext<HomePlanInput>();
  const options = batterySizes
    .filter((size) => size > 0)
    .map((size) => ({ value: String(size), label: `${size} kWh`, sub: t.batteries[size as 5 | 10 | 15], price: `≈ ${euro(batteryCost(size))}` }));

  return (
    <div className="flex flex-col gap-6">
      <Note>{s.netMetering}</Note>
      <Controller
        control={control}
        name="battery"
        render={({ field }) => (
          <OptionCards legend={s.capacity} value={String(field.value || 5)} onChange={(v) => field.onChange(Number(v))} options={options} minWidth={150} />
        )}
      />
      {plan.production > 0 && (
        <Card className="flex flex-col gap-4">
          <span className={questionClass}>{s.selfUse}</span>
          <div className="grid grid-cols-[120px_1fr_48px] items-center gap-3.5">
            <SelfUseBar label={s.withoutBattery} ratio={plan.selfUseWithout} color="bg-line-strong" />
            <SelfUseBar label={s.withBattery} ratio={plan.selfUseWith} color="bg-brand" />
          </div>
        </Card>
      )}
    </div>
  );
}

function SelfUseBar({ label, ratio, color }: { label: string; ratio: number; color: string }) {
  const { percent } = useFormat();
  return (
    <>
      <span className={hintClass}>{label}</span>
      <div className="rounded-full bg-surface">
        <div className={`h-3 rounded-full transition-[width] duration-700 ease-smooth motion-reduce:transition-none ${color}`} style={{ width: percent(ratio) }} />
      </div>
      <span className="text-right font-semibold tabular-nums">{percent(ratio)}</span>
    </>
  );
}

function HeatPumpSettings({ plan }: { plan: HomePlan }) {
  const { heatPumps, calc } = usePlanModel();
  const t = useT();
  const s = t.settings;
  const { euro, percent } = useFormat();
  const { control } = useFormContext<HomePlanInput>();
  const hp = useWatch({ control, name: "hp" });
  const options = (["hybrid", "full"] as const).map((value) => ({
    value,
    label: t.heatPumps[value].label,
    sub: t.heatPumps[value].sub(percent(calc.heatPump.hybridGasShare)),
    price: s.beforeSubsidy(euro(heatPumps[value].cost)),
  }));
  const poorAfter = ["D", "E", "F", "G"].includes(plan.labelAfter);

  return (
    <div className="flex flex-col gap-6">
      <Controller
        control={control}
        name="hp"
        render={({ field }) => (
          <OptionCards legend={s.heatPumpQuestion} value={field.value === "none" ? "hybrid" : field.value} onChange={field.onChange} options={options} minWidth={220} large />
        )}
      />
      {hp === "full" && poorAfter && (
        <Note kind="warning">{s.heatPumpWarning(plan.labelAfter)}</Note>
      )}
    </div>
  );
}

function EvSettings({ plan }: { plan: HomePlan }) {
  const { chargerCost } = usePlanModel();
  const t = useT();
  const s = t.settings;
  const { euro, int } = useFormat();
  const { control } = useFormContext<HomePlanInput>();
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-6">
        <Controller
          control={control}
          name="km"
          render={({ field }) => (
            <RangeField label={s.km} value={field.value} display={int(field.value)} onChange={field.onChange} min={5000} max={40_000} step={1000} unit="km" />
          )}
        />
        <Controller
          control={control}
          name="home"
          render={({ field }) => <RangeField label={s.homeCharged} value={field.value} onChange={field.onChange} min={0} max={100} step={10} unit="%" />}
        />
      </div>
      <Controller
        control={control}
        name="smart"
        render={({ field }) => (
          <Card className="flex items-center justify-between gap-5">
            <Label.Root htmlFor="smart" className="flex flex-col gap-1">
              <span className={questionClass}>{s.smartCharging}</span>
              <span className={hintClass}>{s.smartChargingHint}</span>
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
      <div className="grid grid-cols-2 gap-3">
        <Stat icon={CarIcon} label={s.carUsage} value={`${int(plan.evKwh)} kWh`} />
        <Stat icon={PlugIcon} label={s.charger} value={`≈ ${euro(chargerCost)}`} />
      </div>
    </div>
  );
}
