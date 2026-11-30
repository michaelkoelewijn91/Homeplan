import { homeTypes, maxBuildYear, type HomePlanInput } from "@sustainability/model";
import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { useFormat, useLocalized, useT } from "~/i18n/context";
import { useTenant } from "~/tenants/context";
import { EnergyLabelPicker, LabelBadge } from "../EnergyLabelPicker";
import { BuildPeriodCard } from "../HouseFacts";
import { useFoundHome } from "../lookup-context";
import { hintClass, MoneyInput, OptionCards, RangeField, StatLabel, statTileClass, StatValue, statValueClass, StepHeading } from "../fields";
import { SwapIn } from "../AnimatedText";
import { AreaIcon, BoltIcon, CalendarIcon, EuroIcon, HomeIcon, type IconComponent, PinIcon } from "../icons";
import type { StepProps } from "./types";

export function ConfirmStep({ plan }: StepProps) {
  const { control, register, formState } = useFormContext<HomePlanInput>();
  const [type, year, area, label, woz] = useWatch({ control, name: ["type", "year", "area", "label", "woz"] });
  const { copy } = useTenant();
  const t = useT();
  const c = t.confirm;
  const l = useLocalized();
  const { euro, int, dateShort } = useFormat();
  const typeOptions = homeTypes.map((value) => ({ value, label: t.homeTypes[value].label, sub: t.homeTypes[value].sub }));
  const home = useFoundHome();
  const [wantsEdit, setWantsEdit] = useState(false);
  // Without a found home there is nothing to confirm, so the fields are open right away.
  const editing = wantsEdit || !home;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={c.eyebrow} title={home ? c.titleFound : c.titleManual}>
        {home ? c.introFound : c.introManual}
      </StepHeading>

      <BuildPeriodCard year={year} />

      {home && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Fact icon={PinIcon} term={c.address} value={home.address} wide />
          <Fact icon={HomeIcon} term={c.type} value={t.homeTypes[type].label} />
          <Fact icon={CalendarIcon} term={c.year} value={String(year)} />
          <Fact icon={AreaIcon} term={c.area} value={`${int(area)} m²`} />
          {Number.isFinite(woz) && <Fact icon={EuroIcon} term={c.woz} value={euro(woz)} />}
          <Fact icon={BoltIcon} term={label === "unknown" ? t.energyLabel.estimated : t.energyLabel.title} value={<SwapIn watch={plan.label}><LabelBadge label={plan.label} /></SwapIn>}>
            {home.label && label === home.label && home.labelValidUntil && (
              <span className={hintClass}>{c.validUntil(dateShort(home.labelValidUntil))}</span>
            )}
          </Fact>
        </dl>
      )}

      {home && (
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setWantsEdit((v) => !v)}
          className="-mt-4 min-h-11 self-start text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink"
        >
          {editing ? c.hide : c.change}
        </button>
      )}

      {editing && (
        <>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <OptionCards legend={c.typeQuestion} value={field.value} onChange={field.onChange} options={typeOptions} />
            )}
          />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8">
            <Controller
              control={control}
              name="year"
              render={({ field }) => (
                <RangeField label={c.year} value={field.value} onChange={field.onChange} min={1900} max={maxBuildYear()} step={1} scale={["1900", String(maxBuildYear())]} />
              )}
            />
            <Controller
              control={control}
              name="area"
              render={({ field }) => (
                <RangeField label={c.area} value={field.value} onChange={field.onChange} min={30} max={350} step={5} unit="m²" scale={["30 m²", "350 m²"]} />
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
                {c.assumedLabel.before}
                <strong>{plan.label}</strong>
                {c.assumedLabel.after(year)}
              </p>
            )}
          </div>
          <MoneyInput
            label={c.woz}
            inputMode="numeric"
            step={5000}
            hint={l(copy.wozHint) || undefined}
            error={formState.errors.woz?.message}
            {...register("woz", { valueAsNumber: true })}
          />
        </>
      )}
    </div>
  );
}

/** A home fact as a stat tile (see Stat): icon badge, small label, big value, tinted with the tenant's brand colour. */
function Fact({
  icon,
  term,
  value,
  wide = false,
  children,
}: {
  icon: IconComponent;
  term: string;
  value: React.ReactNode;
  wide?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={`${statTileClass} ${wide ? "col-span-full" : ""}`}>
      <dt>
        <StatLabel icon={icon} watch={typeof value === "string" ? value : undefined}>
          {term}
        </StatLabel>
      </dt>
      <dd className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={statValueClass}>
          <StatValue value={value} />
        </span>
        {children}
      </dd>
    </div>
  );
}
