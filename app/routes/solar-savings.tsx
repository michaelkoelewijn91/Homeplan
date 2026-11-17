import { zodResolver } from "@hookform/resolvers/zod";
import { Label, RadioGroup, Select, Slider, Switch } from "radix-ui";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  calculateSolarSavings,
  orientations,
  panelWattPeakOptions,
  solarSavingsDefaults,
  solarSavingsSchema,
  SYSTEM_LIFETIME_YEARS,
  type SolarSavingsInput,
} from "~/forms/solar-savings";
import type { Route } from "./+types/solar-savings";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Solar savings calculator" },
    {
      name: "description",
      content: "Estimate how much installing solar panels saves on electricity.",
    },
  ];
}

const euro = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const kwh = (value: number) => `${Math.round(value).toLocaleString("en")} kWh`;

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 aria-invalid:border-red-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100";

export default function SolarSavings() {
  const {
    register,
    control,
    formState: { errors },
  } = useForm<SolarSavingsInput>({
    resolver: zodResolver(solarSavingsSchema),
    defaultValues: solarSavingsDefaults,
    mode: "onChange",
  });

  // Recompute on every change; results only show while the input is valid.
  const values = useWatch({ control });
  const parsed = solarSavingsSchema.safeParse(values);
  const result = parsed.success ? calculateSolarSavings(parsed.data) : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 text-gray-900 dark:text-gray-100">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          Solar savings calculator
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          A rough estimate of what solar panels save you on electricity. Results
          update as you type.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <form
          noValidate
          onSubmit={(event) => event.preventDefault()}
          className="space-y-6 rounded-xl border border-gray-200 p-6 dark:border-gray-800"
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <Field
              id="annualConsumption"
              label="Yearly consumption (kWh)"
              error={errors.annualConsumption?.message}
            >
              <input
                id="annualConsumption"
                type="number"
                inputMode="numeric"
                step={100}
                aria-invalid={!!errors.annualConsumption}
                className={inputClass}
                {...register("annualConsumption", { valueAsNumber: true })}
              />
            </Field>

            <Field
              id="electricityPrice"
              label="Electricity price (€ per kWh)"
              error={errors.electricityPrice?.message}
            >
              <input
                id="electricityPrice"
                type="number"
                inputMode="decimal"
                step={0.01}
                aria-invalid={!!errors.electricityPrice}
                className={inputClass}
                {...register("electricityPrice", { valueAsNumber: true })}
              />
            </Field>
          </div>

          <Controller
            control={control}
            name="panelCount"
            render={({ field }) => (
              <Field id="panelCount" label={`Number of panels: ${field.value}`}>
                <Slider.Root
                  id="panelCount"
                  min={1}
                  max={40}
                  step={1}
                  value={[field.value]}
                  onValueChange={([value]) => field.onChange(value)}
                  onValueCommit={field.onBlur}
                  className="relative flex h-5 w-full touch-none items-center select-none"
                >
                  <Slider.Track className="relative h-1.5 grow rounded-full bg-gray-200 dark:bg-gray-800">
                    <Slider.Range className="absolute h-full rounded-full bg-emerald-500" />
                  </Slider.Track>
                  <Slider.Thumb
                    aria-label="Number of panels"
                    className="block size-5 rounded-full border-2 border-emerald-500 bg-white shadow focus:ring-4 focus:ring-emerald-500/30 focus:outline-none"
                  />
                </Slider.Root>
              </Field>
            )}
          />

          <Controller
            control={control}
            name="panelWattPeak"
            render={({ field }) => (
              <Field id="panelWattPeak" label="Panel power">
                <Select.Root
                  value={String(field.value)}
                  onValueChange={(value) => field.onChange(Number(value))}
                >
                  <Select.Trigger
                    id="panelWattPeak"
                    onBlur={field.onBlur}
                    className={`${inputClass} flex items-center justify-between`}
                  >
                    <Select.Value />
                    <Select.Icon className="text-gray-500">▾</Select.Icon>
                  </Select.Trigger>
                  <Select.Portal>
                    <Select.Content
                      position="popper"
                      sideOffset={4}
                      className="z-50 w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-gray-200 bg-white text-gray-900 shadow-lg dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                    >
                      <Select.Viewport className="p-1">
                        {panelWattPeakOptions.map((wp) => (
                          <Select.Item
                            key={wp}
                            value={String(wp)}
                            className="flex cursor-default items-center justify-between rounded px-3 py-2 outline-none select-none data-highlighted:bg-emerald-50 dark:data-highlighted:bg-emerald-950"
                          >
                            <Select.ItemText>{wp} Wp per panel</Select.ItemText>
                            <Select.ItemIndicator className="text-emerald-600">
                              ✓
                            </Select.ItemIndicator>
                          </Select.Item>
                        ))}
                      </Select.Viewport>
                    </Select.Content>
                  </Select.Portal>
                </Select.Root>
              </Field>
            )}
          />

          <Controller
            control={control}
            name="orientation"
            render={({ field }) => (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">
                  Roof orientation
                </legend>
                <RadioGroup.Root
                  value={field.value}
                  onValueChange={field.onChange}
                  className="grid grid-cols-3 gap-2"
                >
                  {Object.entries(orientations).map(([value, { label }]) => (
                    <RadioGroup.Item
                      key={value}
                      value={value}
                      onBlur={field.onBlur}
                      className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-emerald-500/40 data-[state=checked]:border-emerald-500 data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-800 dark:border-gray-700 dark:hover:bg-gray-900 dark:data-[state=checked]:bg-emerald-950 dark:data-[state=checked]:text-emerald-200"
                    >
                      {label}
                    </RadioGroup.Item>
                  ))}
                </RadioGroup.Root>
              </fieldset>
            )}
          />

          <Controller
            control={control}
            name="partialShading"
            render={({ field }) => (
              <div className="flex items-center justify-between gap-4">
                <Label.Root htmlFor="partialShading" className="text-sm">
                  <span className="font-medium">Partial shading</span>
                  <span className="block text-gray-500">
                    Trees or buildings shade the roof part of the day
                  </span>
                </Label.Root>
                <Switch.Root
                  id="partialShading"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  className="relative h-6 w-11 shrink-0 rounded-full bg-gray-300 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 data-[state=checked]:bg-emerald-500 dark:bg-gray-700"
                >
                  <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[22px]" />
                </Switch.Root>
              </div>
            )}
          />
        </form>

        <section
          aria-live="polite"
          className="h-fit rounded-xl bg-emerald-50 p-6 dark:bg-emerald-950/40"
        >
          <h2 className="text-sm font-medium tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
            Estimated savings
          </h2>
          {result ? (
            <>
              <p className="mt-2 text-4xl font-semibold text-emerald-900 dark:text-emerald-100">
                {euro.format(result.yearlySavings)}
                <span className="text-base font-normal"> / year</span>
              </p>
              <dl className="mt-6 space-y-3 text-sm">
                <Stat label="System size" value={`${decimal.format(result.systemKwp)} kWp`} />
                <Stat label="Yearly production" value={kwh(result.yearlyProduction)} />
                <Stat label="Covers your usage" value={`${Math.round(result.coverage * 100)}%`} />
                <Stat label="Installation cost" value={euro.format(result.installationCost)} />
                <Stat label="Payback time" value={`${decimal.format(result.paybackYears)} years`} />
                <Stat
                  label={`Net savings over ${SYSTEM_LIFETIME_YEARS} years`}
                  value={euro.format(result.lifetimeNetSavings)}
                />
              </dl>
            </>
          ) : (
            <p className="mt-2 text-gray-600 dark:text-gray-400">
              Fix the highlighted fields to see your estimate.
            </p>
          )}
          <p className="mt-6 text-xs text-gray-500">
            Dummy model: rough averages, not a quote.
          </p>
        </section>
      </div>
    </main>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label.Root htmlFor={id} className="block text-sm font-medium">
        {label}
      </Label.Root>
      {children}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-emerald-200/60 pb-2 dark:border-emerald-900">
      <dt className="text-gray-600 dark:text-gray-400">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
