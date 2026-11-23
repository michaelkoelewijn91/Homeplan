import { useState } from "react";
import { useFormContext } from "react-hook-form";

import type { CalcConfig } from "~/config/calculation";
import {
  cookingTypes,
  glassTypes,
  heatingTypes,
  insulationLevels,
  insulationThicknessMm,
  roofLevels,
  ventilationTypes,
  type BuildingInput,
  type GlassType,
  type InsulationLevel,
  type ScoreStatus,
} from "~/forms/building";
import type { HomePlan, HomePlanInput } from "~/forms/home-plan";
import { decimal1, euro, int } from "~/lib/format";
import { usePlanModel } from "~/tenants/context";
import { DetailDialog } from "../DetailDialog";
import { LabelBadge, statusDots } from "../EnergyLabelPicker";
import { hintClass, OptionCards, questionClass, Stat, StepHeading, Stepper } from "../fields";
import type { HousePart, StepProps } from "./types";

type OptionMap = Record<string, { label: string; status: ScoreStatus }>;
type Field = Exclude<keyof BuildingInput, "roofKind" | "existingPanels">;
type Kind = "insulation" | "glass" | "installation";
type Row = {
  field: Field;
  title: string;
  value: string;
  assumed: string;
  options: OptionMap;
  kind: Kind;
  note: string;
  part?: HousePart;
  area?: number;
};

const yesNo: OptionMap = {
  no: { label: "Geen douche-wtw", status: "poor" },
  yes: { label: "Douche-wtw aanwezig", status: "good" },
};

const statusText: Record<ScoreStatus, string> = {
  poor: "Hier valt veel te winnen",
  fair: "Kan nog beter",
  good: "In goede staat",
  none: "Niet van toepassing",
};

const insulationNote = "Ingeschat op basis van bouwjaar en energielabel. Hoe hoger de Rc-waarde, hoe beter dit deel de warmte binnenhoudt. De dikte is een indicatie en hangt af van het materiaal.";
const glassNote = "Ingeschat op basis van het bouwjaar. Hoe lager de U-waarde, hoe minder warmte via het glas verdwijnt.";

const panelsLabel = (count: number) => (count === 0 ? "Geen zonnepanelen" : count === 1 ? "1 paneel" : `${count} panelen`);

const toOption = (field: Field, value: string): string | boolean => (field === "showerRecovery" ? value === "yes" : value);

/** The Rc or U value of an option, from the tenant's calculation numbers. */
function thermalValue(kind: Kind, value: string, building: CalcConfig["building"]) {
  if (kind === "insulation" && value in building.rc) return `Rc ${decimal1(building.rc[value as InsulationLevel])}`;
  if (kind === "glass") return `U ${decimal1(building.glassU[value as GlassType])}`;
  return undefined;
}

/** Indicative thickness of an insulation option; undefined for glass, installations and "niet aanwezig". */
function thicknessLabel(kind: Kind, value: string, building: CalcConfig["building"]) {
  if (kind !== "insulation" || !(value in building.rc)) return undefined;
  const mm = insulationThicknessMm(value as InsulationLevel, building);
  return mm === 0 ? "0 mm" : `≈ ${mm} mm`;
}

function rows(plan: HomePlan) {
  const b = plan.building;
  const a = plan.assumed;
  const apartment = plan.input.type === "apartment";
  const insulation: Row[] = [
    { field: "facade", title: "Gevel", value: b.facade, assumed: a.facade, options: insulationLevels, kind: "insulation", note: insulationNote, part: "facade", area: plan.areas.facade },
    { field: "glassGround", title: "Glas begane grond", value: b.glassGround, assumed: a.glassGround, options: glassTypes, kind: "glass", note: glassNote, part: "glass", area: plan.areas.glassGround },
    ...(apartment
      ? []
      : ([
          { field: "glassUpper", title: "Glas verdieping", value: b.glassUpper, assumed: a.glassUpper, options: glassTypes, kind: "glass", note: glassNote, part: "glass", area: plan.areas.glassUpper },
          { field: "floor", title: "Vloer", value: b.floor, assumed: a.floor, options: roofLevels, kind: "insulation", note: insulationNote, part: "floor", area: plan.areas.floor },
          { field: "pitchedRoof", title: "Schuin dak", value: b.pitchedRoof, assumed: a.pitchedRoof, options: roofLevels, kind: "insulation", note: insulationNote, part: "roof", area: plan.areas.pitchedRoof },
          { field: "flatRoof", title: "Plat dak", value: b.flatRoof, assumed: a.flatRoof, options: roofLevels, kind: "insulation", note: insulationNote, part: "roof", area: plan.areas.flatRoof },
        ] satisfies Row[])),
  ];
  const installations: Row[] = [
    { field: "heating", title: "Verwarming", value: b.heating, assumed: a.heating, options: heatingTypes, kind: "installation", note: "Je verwarming bepaalt voor een groot deel hoeveel gas je gebruikt." },
    { field: "ventilation", title: "Ventilatie", value: b.ventilation, assumed: a.ventilation, options: ventilationTypes, kind: "installation", note: "Goede ventilatie houdt de lucht gezond. Slimme systemen verliezen daarbij minder warmte." },
    { field: "cooking", title: "Koken", value: b.cooking, assumed: a.cooking, options: cookingTypes, kind: "installation", note: "Elektrisch koken is nodig om helemaal van het gas af te kunnen." },
    { field: "showerRecovery", title: "Warmte uit douchewater", value: b.showerRecovery ? "yes" : "no", assumed: a.showerRecovery ? "yes" : "no", options: yesNo, kind: "installation", note: "Een douche-wtw warmt koud water voor met het warme afvoerwater." },
  ];
  return { insulation, installations };
}

export function ScoreStep({ plan, onFocusPart }: StepProps) {
  const { calc } = usePlanModel();
  const { setValue } = useFormContext<HomePlanInput>();
  const [openField, setOpenField] = useState<Field | "panels" | null>(null);
  // Edits stay a draft until "Wijzig", so closing the dialog any other way discards them.
  const [draft, setDraft] = useState("");
  const [draftPanels, setDraftPanels] = useState(0);
  const { insulation, installations } = rows(plan);
  const open = [...insulation, ...installations].find((r) => r.field === openField);
  const panels = plan.input.existingPanels;

  const openRow = (row: Row) => {
    setDraft(row.value);
    setOpenField(row.field);
    onFocusPart(row.part ?? null);
  };
  const openPanels = () => {
    setDraftPanels(panels);
    setOpenField("panels");
  };
  const close = () => {
    setOpenField(null);
    onFocusPart(null);
  };
  const confirmRow = () => {
    if (!open) return;
    // Choosing our assumption stores null, so it keeps following the build year and label.
    const value = draft === open.assumed ? null : toOption(open.field, draft);
    setValue(open.field, value as never, { shouldDirty: true, shouldValidate: true });
  };
  const confirmPanels = () => setValue("existingPanels", draftPanels, { shouldDirty: true, shouldValidate: true });

  const selected = open?.options[draft];
  const selectedThermal = open && thermalValue(open.kind, draft, calc.building);
  const selectedThickness = open && thicknessLabel(open.kind, draft, calc.building);
  const hasArea = (open?.area ?? 0) > 0;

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

      <RowGroup title="Isolatie" rows={insulation} onOpen={openRow} />
      <RowGroup title="Installaties" rows={installations} onOpen={openRow} />

      <section>
        <h2 className={`${questionClass} mb-3.5`}>Energie opwekken</h2>
        <button type="button" onClick={openPanels} className={rowClass}>
          <span className={`size-2.5 flex-none rounded-full ${panels > 0 ? statusDots.good : statusDots.poor}`} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold text-ink">Zonnepanelen</span>
            <span className={hintClass}>{panelsLabel(panels)}</span>
          </span>
          <span className="text-sm font-semibold text-brand">Aanpassen</span>
        </button>
      </section>

      <p className={hintClass}>Deze inschatting wordt alleen gebruikt voor jouw advies, niet voor je WOZ-waarde.</p>

      <DetailDialog open={!!open} onOpenChange={(v) => !v && close()} title={open?.title ?? ""} onConfirm={confirmRow}>
        {open && selected && (
          <>
            <div className="flex flex-col gap-4">
              <Summary label={selected.label} status={selected.status} />
              {(selectedThermal || hasArea) && (
                <div className={`grid grid-cols-2 gap-3 ${selectedThickness && hasArea ? "sm:grid-cols-3" : ""}`}>
                  {selectedThickness && <Stat label="Dikte" value={selectedThickness} />}
                  {selectedThermal && <Stat label={open.kind === "glass" ? "U-waarde" : "Isolatiewaarde"} value={selectedThermal} />}
                  {hasArea && (
                    <div className={`grid ${selectedThickness ? "max-sm:col-span-2" : ""}`}>
                      <Stat label="Oppervlak" value={`${int(open.area ?? 0)} m²`} />
                    </div>
                  )}
                </div>
              )}
              {selected.status !== "none" && <p className={hintClass}>{open.note}</p>}
            </div>
            <OptionCards
              legend="Wat klopt voor jouw woning?"
              value={draft}
              onChange={setDraft}
              options={Object.entries(open.options).map(([value, o]) => ({
                value,
                label: o.label,
                sub: [thicknessLabel(open.kind, value, calc.building), thermalValue(open.kind, value, calc.building)].filter(Boolean).join(" · ") || undefined,
                badge: value === open.assumed ? "Onze aanname" : undefined,
              }))}
              minWidth={220}
            />
          </>
        )}
      </DetailDialog>

      <DetailDialog open={openField === "panels"} onOpenChange={(v) => !v && close()} title="Zonnepanelen" onConfirm={confirmPanels}>
        <div className="flex flex-col gap-4">
          <Summary label={panelsLabel(draftPanels)} status={draftPanels > 0 ? "good" : "poor"} />
          <p className={hintClass}>Heb je al zonnepanelen? Dan rekenen we die mee in je huidige situatie.</p>
        </div>
        <Stepper label="Aantal panelen op je dak" value={draftPanels} onChange={setDraftPanels} min={0} max={40} decLabel="Minder panelen" incLabel="Meer panelen" />
      </DetailDialog>
    </div>
  );
}

function Summary({ label, status }: { label: string; status: ScoreStatus }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-display text-lg font-semibold text-ink">{label}</span>
      <span className="flex items-center gap-2 text-sm text-muted-strong">
        <span className={`size-2.5 flex-none rounded-full ${statusDots[status]}`} />
        {statusText[status]}
      </span>
    </div>
  );
}

const rowClass =
  "flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl border-[1.5px] border-line bg-white px-[18px] py-3 text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function RowGroup({ title, rows, onOpen }: { title: string; rows: Row[]; onOpen: (row: Row) => void }) {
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
