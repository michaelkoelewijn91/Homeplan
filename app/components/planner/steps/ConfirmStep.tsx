import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { homeTypes, maxBuildYear, type HomePlanInput } from "~/forms/home-plan";
import { euro, int } from "~/lib/format";
import { useTenant } from "~/tenants/context";
import { EnergyLabelPicker, LabelBadge } from "../EnergyLabelPicker";
import { BuildPeriodCard, validUntil } from "../HouseFacts";
import { useFoundHome } from "../lookup-context";
import { hintClass, MoneyInput, OptionCards, RangeField, StepHeading } from "../fields";
import type { StepProps } from "./types";

const typeOptions = Object.entries(homeTypes).map(([value, t]) => ({
  value: value as keyof typeof homeTypes,
  label: t.label,
  sub: t.sub,
}));

export function ConfirmStep({ plan }: StepProps) {
  const { control, register, formState } = useFormContext<HomePlanInput>();
  const [type, year, area, label, woz] = useWatch({ control, name: ["type", "year", "area", "label", "woz"] });
  const { copy } = useTenant();
  const home = useFoundHome();
  const [wantsEdit, setWantsEdit] = useState(false);
  // Without a found home there is nothing to confirm, so the fields are open right away.
  const editing = wantsEdit || !home;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Jouw woning" title={home ? "Is dit je woning?" : "Vertel iets over je woning."}>
        {home
          ? "Dit vonden we in openbare bronnen. Op basis hiervan schatten we hoe je woning er nu voor staat."
          : "We konden je woning niet automatisch ophalen. Kies wat het dichtst in de buurt komt, je kunt alles later aanpassen."}
      </StepHeading>

      {home && (
        <dl className="divide-y divide-line-soft rounded-[20px] border border-line-soft">
          <Fact term="Adres" value={home.address} />
          <Fact term="Type woning" value={homeTypes[type].label} />
          <Fact term="Bouwjaar" value={String(year)} />
          <Fact term="Woonoppervlak" value={`${int(area)} m²`} />
          {Number.isFinite(woz) && <Fact term="WOZ-waarde" value={euro(woz)} />}
          <div className="flex items-center justify-between gap-4 px-5 py-3.5">
            <dt className="text-sm text-muted-strong">{label === "unknown" ? "Geschat energielabel" : "Energielabel"}</dt>
            <dd className="flex items-center gap-3">
              {home.label && label === home.label && home.labelValidUntil && (
                <span className={hintClass}>geldig tot {validUntil.format(new Date(home.labelValidUntil))}</span>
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
          {editing ? "Gegevens verbergen" : "Nee, ik wil iets aanpassen"}
        </button>
      )}

      {editing && (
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
          <div>
            <Controller
              control={control}
              name="label"
              render={({ field }) => <EnergyLabelPicker value={field.value} onChange={field.onChange} />}
            />
            {label === "unknown" && (
              <p className={`${hintClass} mt-3`}>
                We gaan uit van label <strong>{plan.label}</strong>, gebruikelijk voor woningen uit {year}.
              </p>
            )}
          </div>
          <MoneyInput
            label="WOZ-waarde"
            inputMode="numeric"
            step={5000}
            hint={copy.wozHint}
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
