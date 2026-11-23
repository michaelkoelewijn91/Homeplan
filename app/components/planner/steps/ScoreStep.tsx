import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";

import {
  cookingTypes,
  glassTypes,
  heatingTypes,
  insulationLevels,
  roofLevels,
  ventilationTypes,
  type BuildingInput,
  type ScoreStatus,
} from "~/forms/building";
import type { HomePlan, HomePlanInput } from "~/forms/home-plan";
import { euro, int } from "~/lib/format";
import { DetailDialog } from "../DetailDialog";
import { LabelBadge, statusDots } from "../EnergyLabelPicker";
import { hintClass, OptionCards, questionClass, Stat, StepHeading, Stepper } from "../fields";
import type { HousePart, StepProps } from "./types";

type OptionMap = Record<string, { label: string; status: ScoreStatus }>;
type Field = Exclude<keyof BuildingInput, "roofKind" | "existingPanels">;
type Row = {
  field: Field;
  title: string;
  value: string;
  options: OptionMap;
  part?: HousePart;
  hint?: string;
};

const yesNo: OptionMap = {
  no: { label: "Geen douche-wtw", status: "poor" },
  yes: { label: "Douche-wtw aanwezig", status: "good" },
};

const toOption = (field: Field, value: string): string | boolean => (field === "showerRecovery" ? value === "yes" : value);

function rows(plan: HomePlan) {
  const b = plan.building;
  const apartment = plan.input.type === "apartment";
  const insulation: Row[] = [
    { field: "facade", title: "Gevel", value: b.facade, options: insulationLevels, part: "facade", hint: `Ongeveer ${int(plan.areas.facade)} m²` },
    { field: "glassGround", title: "Glas begane grond", value: b.glassGround, options: glassTypes, part: "glass" },
    ...(apartment
      ? []
      : ([
          { field: "glassUpper", title: "Glas verdieping", value: b.glassUpper, options: glassTypes, part: "glass" },
          { field: "floor", title: "Vloer", value: b.floor, options: roofLevels, part: "floor", hint: `Ongeveer ${int(plan.areas.floor)} m²` },
          { field: "pitchedRoof", title: "Schuin dak", value: b.pitchedRoof, options: roofLevels, part: "roof" },
          { field: "flatRoof", title: "Plat dak", value: b.flatRoof, options: roofLevels, part: "roof" },
        ] satisfies Row[])),
  ];
  const installations: Row[] = [
    { field: "heating", title: "Verwarming", value: b.heating, options: heatingTypes },
    { field: "ventilation", title: "Ventilatie", value: b.ventilation, options: ventilationTypes },
    { field: "cooking", title: "Koken", value: b.cooking, options: cookingTypes },
    { field: "showerRecovery", title: "Warmte uit douchewater", value: b.showerRecovery ? "yes" : "no", options: yesNo },
  ];
  return { insulation, installations };
}

export function ScoreStep({ plan, onFocusPart }: StepProps) {
  const { control, setValue, getValues } = useFormContext<HomePlanInput>();
  const [openField, setOpenField] = useState<Field | "panels" | null>(null);
  const { insulation, installations } = rows(plan);
  const open = [...insulation, ...installations].find((r) => r.field === openField);

  const openRow = (row: Row) => {
    setOpenField(row.field);
    onFocusPart(row.part ?? null);
  };
  const close = () => {
    setOpenField(null);
    onFocusPart(null);
  };
  const setField = (field: Field, value: string | boolean | null) =>
    setValue(field, value as never, { shouldDirty: true, shouldValidate: true });

  const panels = plan.input.existingPanels;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Woningscore" title="Zo staat je woning ervoor.">
        Dit zijn onze inschattingen op basis van bouwjaar, type en label. Is er al iets verbeterd? Klik op een onderdeel
        om het aan te passen.
      </StepHeading>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3" aria-label="Huidige situatie">
        <div className="flex flex-col gap-2 rounded-2xl bg-surface px-5 py-[18px]">
          <span className="text-[13px] font-medium text-muted-strong">Energielabel</span>
          <LabelBadge label={plan.label} />
        </div>
        <Stat label="Energiekosten" value={euro(plan.current.cost)} />
        <Stat label="Gas" value={`${int(plan.current.gas)} m³`} />
        <Stat label="Stroom" value={`${int(plan.current.elec)} kWh`} />
        <Stat label="Opwek" value={`${int(plan.current.production)} kWh`} />
        <Stat label="CO₂" value={`${int(plan.current.co2)} kg`} />
      </section>

      <RowGroup title="Isolatie" rows={insulation} plan={plan} onOpen={openRow} />
      <RowGroup title="Installaties" rows={installations} plan={plan} onOpen={openRow} />

      <section>
        <h2 className={`${questionClass} mb-3.5`}>Energie opwekken</h2>
        <button type="button" onClick={() => setOpenField("panels")} className={rowClass}>
          <span className={`size-2.5 flex-none rounded-full ${panels > 0 ? statusDots.good : statusDots.poor}`} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold text-ink">Zonnepanelen</span>
            <span className={hintClass}>{panels > 0 ? `${panels} panelen` : "Geen zonnepanelen"}</span>
          </span>
          <span className="text-sm font-semibold text-brand">Aanpassen</span>
        </button>
      </section>

      <p className={hintClass}>Deze inschatting wordt alleen gebruikt voor jouw advies, niet voor je WOZ-waarde.</p>

      <DetailDialog
        open={!!open}
        onOpenChange={(v) => !v && close()}
        title={open?.title ?? ""}
        description={open?.hint}
      >
        {open && (
          <>
            <OptionCards
              legend="Wat klopt voor jouw woning?"
              value={open.value}
              onChange={(v) => setField(open.field, toOption(open.field, v))}
              options={Object.entries(open.options).map(([value, o]) => ({ value, label: o.label }))}
              minWidth={170}
            />
            {getValues(open.field) !== null && (
              <button
                type="button"
                onClick={() => setField(open.field, null)}
                className="min-h-11 self-start text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink"
              >
                Terug naar onze aanname
              </button>
            )}
          </>
        )}
      </DetailDialog>

      <DetailDialog open={openField === "panels"} onOpenChange={(v) => !v && close()} title="Zonnepanelen" description="Heb je al zonnepanelen? Dan rekenen we die mee in je huidige situatie.">
        <Controller
          control={control}
          name="existingPanels"
          render={({ field }) => (
            <Stepper label="Aantal panelen op je dak" value={field.value} onChange={field.onChange} min={0} max={40} decLabel="Minder panelen" incLabel="Meer panelen" />
          )}
        />
      </DetailDialog>
    </div>
  );
}

const rowClass =
  "flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl border-[1.5px] border-line bg-white px-[18px] py-3 text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function RowGroup({ title, rows, onOpen }: { title: string; rows: Row[]; plan: HomePlan; onOpen: (row: Row) => void }) {
  return (
    <section>
      <h2 className={`${questionClass} mb-3.5`}>{title}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
        {rows.map((row) => {
          const option = row.options[row.value];
          return (
            <li key={row.field}>
              <button type="button" onClick={() => onOpen(row)} className={rowClass}>
                <span className={`size-2.5 flex-none rounded-full ${statusDots[option.status]}`} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15px] font-semibold text-ink">{row.title}</span>
                  <span className={hintClass}>{option.label}</span>
                </span>
                <span className="text-sm font-semibold text-brand">Aanpassen</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
