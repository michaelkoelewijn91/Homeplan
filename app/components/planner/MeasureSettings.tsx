import { Label, Switch } from "radix-ui";
import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { measureVariants, variantMeasures, type VariantMeasure } from "~/forms/building";
import { batteryOptions, orientations, type HomePlan, type HomePlanInput, type MeasureKey } from "~/forms/home-plan";
import { decimal1, euro, int, percent } from "~/lib/format";
import { maxPanelsFor } from "~/lib/roof";
import { usePlanModel } from "~/tenants/context";
import { Card, hintClass, Note, OptionCards, questionClass, RangeField, Stat, Stepper } from "./fields";
import { RoofFacts } from "./HouseFacts";
import { useFoundHome } from "./lookup-context";

export const configurableMeasures: readonly MeasureKey[] = [...variantMeasures, "solar", "battery", "hp", "ev"];

const orientOptions = Object.entries(orientations).map(([value, o]) => ({
  value: value as keyof typeof orientations,
  label: o.label,
  sub: o.sub,
}));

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
  const { setValue } = useFormContext<HomePlanInput>();
  const variantsOf = (variant: string) => ({ ...plan.input.measureVariants, [measure]: variant }) as HomePlanInput["measureVariants"];
  const priceOf = (variant: string) => {
    const selectedMeasures = [...new Set<MeasureKey>([...plan.selection.selected, measure])];
    const preview = model.calculatePlan({ ...plan.input, selectedMeasures, measureVariants: variantsOf(variant) });
    return preview.measures.find((m) => m.key === measure)?.purchase ?? 0;
  };
  const options = Object.entries(measureVariants[measure] as Record<string, { name: string; sub: string }>)
    .filter(([value]) => plan.hasCavity || measure !== "facade" || value !== "cavity")
    .map(([value, variant]) => ({ value, label: variant.name, sub: variant.sub, price: `≈ ${euro(priceOf(value))}` }));

  return (
    <OptionCards
      legend="Kies een uitvoering"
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
  const { control, setValue } = useFormContext<HomePlanInput>();
  const panels = useWatch({ control, name: "panels" });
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
          <OptionCards legend="Op welke kant ligt je dak?" value={field.value} onChange={field.onChange} options={orientOptions} minWidth={150} />
        )}
      />
      <Controller
        control={control}
        name="panels"
        render={({ field }) => (
          <Stepper
            label="Aantal panelen"
            value={field.value}
            onChange={field.onChange}
            min={minPanels}
            max={max}
            decLabel="Minder panelen"
            incLabel="Meer panelen"
            hint={`Panelen van ${int(calc.solar.panelKwp * 1000)} Wp · ${decimal1(plan.systemKwp)} kWp totaal${roofMax ? ` · maximaal ${roofMax} op je dak` : ""}`}
          />
        )}
      />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Opwek per jaar" value={`${int(plan.systemKwp * calc.solar.yieldPerKwp[plan.input.orient])} kWh`} />
        <Stat label="Dekt van je verbruik" value={percent(plan.coverage)} />
      </div>
    </div>
  );
}

function BatterySettings({ plan }: { plan: HomePlan }) {
  const { batteryCost } = usePlanModel();
  const { control } = useFormContext<HomePlanInput>();
  const options = batteryOptions
    .filter((o) => o.value > 0)
    .map((o) => ({ value: String(o.value), label: o.label, sub: o.sub, price: `≈ ${euro(batteryCost(o.value))}` }));

  return (
    <div className="flex flex-col gap-6">
      <Note>
        De salderingsregeling stopt op 1 januari 2027. Daarna levert teruggeleverde stroom veel minder op, en gaat een
        batterij zich beter terugverdienen.
      </Note>
      <Controller
        control={control}
        name="battery"
        render={({ field }) => (
          <OptionCards legend="Kies een capaciteit" value={String(field.value || 5)} onChange={(v) => field.onChange(Number(v))} options={options} minWidth={150} />
        )}
      />
      {plan.production > 0 && (
        <Card className="flex flex-col gap-4">
          <span className={questionClass}>Deel van je zonnestroom dat je zelf gebruikt</span>
          <div className="grid grid-cols-[120px_1fr_48px] items-center gap-3.5">
            <SelfUseBar label="Zonder batterij" ratio={plan.selfUseWithout} color="bg-line-strong" />
            <SelfUseBar label="Met batterij" ratio={plan.selfUseWith} color="bg-brand" />
          </div>
        </Card>
      )}
    </div>
  );
}

function SelfUseBar({ label, ratio, color }: { label: string; ratio: number; color: string }) {
  return (
    <>
      <span className={hintClass}>{label}</span>
      <div className="rounded-full bg-surface">
        <div className={`h-3 rounded-full transition-[width] duration-300 ${color}`} style={{ width: percent(ratio) }} />
      </div>
      <span className="text-right font-semibold tabular-nums">{percent(ratio)}</span>
    </>
  );
}

function HeatPumpSettings({ plan }: { plan: HomePlan }) {
  const { heatPumps } = usePlanModel();
  const { control } = useFormContext<HomePlanInput>();
  const hp = useWatch({ control, name: "hp" });
  const options = (["hybrid", "full"] as const).map((value) => ({
    value,
    label: heatPumps[value].label,
    sub: heatPumps[value].sub,
    price: `≈ ${euro(heatPumps[value].cost)} vóór subsidie`,
  }));
  const poorAfter = ["D", "E", "F", "G"].includes(plan.labelAfter);

  return (
    <div className="flex flex-col gap-6">
      <Controller
        control={control}
        name="hp"
        render={({ field }) => (
          <OptionCards legend="Welke warmtepomp past bij jou?" value={field.value === "none" ? "hybrid" : field.value} onChange={field.onChange} options={options} minWidth={220} large />
        )}
      />
      {hp === "full" && poorAfter && (
        <Note kind="warning">
          Met label {plan.labelAfter} na dit pakket kan een volledig elektrische warmtepomp het op koude dagen zwaar
          krijgen. Eerst verder isoleren, of beginnen met een hybride, is meestal de slimste volgorde.
        </Note>
      )}
    </div>
  );
}

function EvSettings({ plan }: { plan: HomePlan }) {
  const { chargerCost } = usePlanModel();
  const { control } = useFormContext<HomePlanInput>();
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-6">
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
          render={({ field }) => <RangeField label="Thuis geladen" value={field.value} onChange={field.onChange} min={0} max={100} step={10} unit="%" />}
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
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Verbruik auto" value={`${int(plan.evKwh)} kWh`} />
        <Stat label="Laadpaal" value={`≈ ${euro(chargerCost)}`} />
      </div>
    </div>
  );
}
