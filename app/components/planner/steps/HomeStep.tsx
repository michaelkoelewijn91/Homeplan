import { Controller, useFormContext, useWatch } from "react-hook-form";

import { homeTypes, maxBuildYear, type HomePlan, type HomePlanInput } from "~/forms/home-plan";
import { useTenant } from "~/tenants/context";
import { AddressCheck } from "../AddressCheck";
import { EnergyLabelPicker } from "../EnergyLabelPicker";
import { BuildPeriodCard, validUntil } from "../HouseFacts";
import { useAddressRevealed, useFoundHome } from "../lookup-context";
import { hintClass, MoneyInput, OptionCards, RangeField, StepHeading, Stepper } from "../fields";

const typeOptions = Object.entries(homeTypes).map(([value, t]) => ({
  value: value as keyof typeof homeTypes,
  label: t.label,
  sub: t.sub,
}));

export function HomeStep({ plan }: { plan: HomePlan }) {
  const { control, register, formState } = useFormContext<HomePlanInput>();
  const [label, year] = useWatch({ control, name: ["label", "year"] });
  const { copy } = useTenant();
  const home = useFoundHome();
  const [revealed] = useAddressRevealed();

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Jouw woning" title="We beginnen bij je woning.">
        {copy.homeIntro ??
          "Met een paar basisgegevens schatten we je energieverbruik. Twijfel je ergens over? Kies wat het dichtst in de buurt komt — je kunt alles later aanpassen."}
      </StepHeading>

      <AddressCheck />

      {revealed && (
        <>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <OptionCards legend="Wat voor woning heb je?" value={field.value} onChange={field.onChange} options={typeOptions} />
            )}
          />

          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8">
            <Controller
              control={control}
              name="year"
              render={({ field }) => (
                <RangeField label="Bouwjaar" value={field.value} onChange={field.onChange} min={1900} max={maxBuildYear()} step={1} scale={["1900", String(maxBuildYear())]} />
              )}
            />
            <Controller
              control={control}
              name="area"
              render={({ field }) => (
                <RangeField label="Woonoppervlak" value={field.value} onChange={field.onChange} min={30} max={350} step={5} unit="m²" scale={["30 m²", "350 m²"]} />
              )}
            />
          </div>

          <BuildPeriodCard year={year} />

          <div>
            <Controller
              control={control}
              name="label"
              render={({ field }) => <EnergyLabelPicker value={field.value} onChange={field.onChange} />}
            />
            {home?.label && label === home.label && (
              <p className={`${hintClass} mt-3`}>
                Geregistreerd label volgens EP-Online
                {home.labelValidUntil ? `, geldig tot ${validUntil.format(new Date(home.labelValidUntil))}` : ""}.
              </p>
            )}
            {label === "unknown" && (
              <p className={`${hintClass} mt-3`}>
                We gaan uit van label <strong>{plan.label}</strong>, gebruikelijk voor woningen uit {year}. Zoek je exacte
                label op via ep-online.nl.
              </p>
            )}
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] items-start gap-8">
            <MoneyInput
              label="WOZ-waarde"
              inputMode="numeric"
              step={5000}
              hint={copy.wozHint}
              error={formState.errors.woz?.message}
              {...register("woz", { valueAsNumber: true })}
            />
            <Controller
              control={control}
              name="persons"
              render={({ field }) => (
                <Stepper
                  label="Aantal bewoners"
                  value={field.value}
                  onChange={field.onChange}
                  min={1}
                  max={8}
                  decLabel="Minder bewoners"
                  incLabel="Meer bewoners"
                />
              )}
            />
          </div>
        </>
      )}
    </div>
  );
}
