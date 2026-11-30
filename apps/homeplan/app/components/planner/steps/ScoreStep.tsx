import {
  cookingTypes,
  glassTypes,
  heatingTypes,
  insulationLevels,
  insulationThicknessMm,
  roofLevels,
  ventilationTypes,
  type CalcConfig,
  type BuildingInput,
  type GlassType,
  type InsulationLevel,
  type ScoreStatus,
  type HomePlan,
  type HomePlanInput,
} from "@sustainability/model";
import { RadioGroup } from "radix-ui";
import { useId, useState } from "react";
import { useFormContext } from "react-hook-form";

import { useFormat, useT } from "~/i18n/context";
import type { Messages } from "~/i18n/messages";
import type { Format } from "~/lib/format";
import { usePlanModel } from "~/tenants/context";
import { DetailDialog } from "../DetailDialog";
import { LabelBadge, statusDots } from "../EnergyLabelPicker";
import { hintClass, Note, OptionCards, questionClass, Stat, StepHeading, Stepper } from "../fields";
import { BoltIcon, EuroIcon, FlameIcon, LeafIcon, ShieldIcon, SunIcon } from "../icons";
import type { HousePart, StepProps } from "./types";

/** Value → status of an option; its label comes from `labels`. */
type OptionMap = Record<string, ScoreStatus>;
type Field = Exclude<keyof BuildingInput, "roofKind" | "existingPanels">;
type Kind = "insulation" | "glass" | "installation";
type Row = {
  field: Field;
  value: string;
  assumed: string;
  options: OptionMap;
  labels: Record<string, string>;
  kind: Kind;
  note: string;
  part?: HousePart;
  area?: number;
};

const yesNo: OptionMap = { no: "poor", yes: "good" };

const toOption = (field: Field, value: string): string | boolean => (field === "showerRecovery" ? value === "yes" : value);

/** The Rc or U value of an option, from the tenant's calculation numbers. */
function thermalValue(f: Format, kind: Kind, value: string, building: CalcConfig["building"]) {
  if (kind === "insulation" && value in building.rc) return `Rc ${f.decimal1(building.rc[value as InsulationLevel])}`;
  if (kind === "glass") return `U ${f.decimal1(building.glassU[value as GlassType])}`;
  return undefined;
}

/** Indicative thickness of an insulation option; undefined for glass, installations and "niet aanwezig". */
function thicknessLabel(kind: Kind, value: string, building: CalcConfig["building"]) {
  if (kind !== "insulation" || !(value in building.rc)) return undefined;
  const mm = insulationThicknessMm(value as InsulationLevel, building);
  return mm === 0 ? "0 mm" : `≈ ${mm} mm`;
}

function rows(t: Messages, plan: HomePlan) {
  const b = plan.building;
  const a = plan.assumed;
  const n = t.score.notes;
  const l = t.building;
  const apartment = plan.input.type === "apartment";
  const insulation: Row[] = [
    { field: "facade", value: b.facade, assumed: a.facade, options: insulationLevels, labels: l.insulation, kind: "insulation", note: n.insulation, part: "facade", area: plan.areas.facade },
    { field: "glassGround", value: b.glassGround, assumed: a.glassGround, options: glassTypes, labels: l.glass, kind: "glass", note: n.glass, part: "glass", area: plan.areas.glassGround },
    ...(apartment
      ? []
      : ([
          { field: "glassUpper", value: b.glassUpper, assumed: a.glassUpper, options: glassTypes, labels: l.glass, kind: "glass", note: n.glass, part: "glass", area: plan.areas.glassUpper },
          { field: "floor", value: b.floor, assumed: a.floor, options: roofLevels, labels: l.insulation, kind: "insulation", note: n.insulation, part: "floor", area: plan.areas.floor },
          { field: "pitchedRoof", value: b.pitchedRoof, assumed: a.pitchedRoof, options: roofLevels, labels: l.insulation, kind: "insulation", note: n.insulation, part: "roof", area: plan.areas.pitchedRoof },
          { field: "flatRoof", value: b.flatRoof, assumed: a.flatRoof, options: roofLevels, labels: l.insulation, kind: "insulation", note: n.insulation, part: "roof", area: plan.areas.flatRoof },
        ] satisfies Row[])),
  ];
  const installations: Row[] = [
    { field: "heating", value: b.heating, assumed: a.heating, options: heatingTypes, labels: l.heating, kind: "installation", note: n.heating },
    { field: "ventilation", value: b.ventilation, assumed: a.ventilation, options: ventilationTypes, labels: l.ventilation, kind: "installation", note: n.ventilation },
    { field: "cooking", value: b.cooking, assumed: a.cooking, options: cookingTypes, labels: l.cooking, kind: "installation", note: n.cooking },
    { field: "showerRecovery", value: b.showerRecovery ? "yes" : "no", assumed: a.showerRecovery ? "yes" : "no", options: yesNo, labels: l.showerRecovery, kind: "installation", note: n.showerRecovery },
  ];
  return { insulation, installations };
}

export function ScoreStep({ plan, onFocusPart }: StepProps) {
  const { calc } = usePlanModel();
  const t = useT();
  const sc = t.score;
  const f = useFormat();
  const { euro, int } = f;
  const { setValue } = useFormContext<HomePlanInput>();
  const [openField, setOpenField] = useState<Field | "panels" | null>(null);
  // Edits stay a draft until "Wijzig", so closing the dialog any other way discards them.
  const [draft, setDraft] = useState("");
  const [draftPanels, setDraftPanels] = useState(0);
  const { insulation, installations } = rows(t, plan);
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

  const selected = open && draft in open.options ? { label: open.labels[draft], status: open.options[draft] } : undefined;
  const selectedThermal = open && thermalValue(f, open.kind, draft, calc.building);
  const selectedThickness = open && thicknessLabel(open.kind, draft, calc.building);
  const hasArea = (open?.area ?? 0) > 0;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={sc.eyebrow} title={sc.title}>
        {sc.intro}
      </StepHeading>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3" aria-label={sc.current}>
        <Stat icon={ShieldIcon} label={t.energyLabel.title} value={<LabelBadge label={plan.label} />} />
        <Stat icon={EuroIcon} label={sc.energyCost} value={euro(plan.current.cost)} />
        <Stat icon={FlameIcon} label={sc.gas} value={`${int(plan.current.gas)} m³`} />
        <Stat icon={BoltIcon} label={sc.electricity} value={`${int(plan.current.elec)} kWh`} />
        <Stat icon={SunIcon} label={sc.production} value={`${int(plan.current.production)} kWh`} />
        <Stat icon={LeafIcon} label={sc.co2} value={`${int(plan.current.co2)} kg`} />
      </section>

      <RowGroup title={sc.insulation} rows={insulation} onOpen={openRow} />
      <RowGroup title={sc.installations} rows={installations} onOpen={openRow} />

      <section>
        <h2 className={`${questionClass} mb-3.5`}>{sc.generation}</h2>
        <button type="button" onClick={openPanels} className={rowClass}>
          <span className={`size-2.5 flex-none rounded-full ${panels > 0 ? statusDots.good : statusDots.poor}`} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold text-ink">{sc.solar}</span>
            <span className={hintClass}>{sc.panelsCount(panels)}</span>
          </span>
          <span className="text-sm font-semibold text-brand">{t.common.edit}</span>
        </button>
      </section>

      <p className={hintClass}>{sc.privacy}</p>

      <DetailDialog open={!!open} onOpenChange={(v) => !v && close()} title={open ? sc.parts[open.field] : ""} onConfirm={confirmRow}>
        {open && selected && (
          <>
            <PartSummary
              eyebrow={sc.yours(sc.parts[open.field].toLowerCase())}
              label={selected.label}
              status={selected.status}
              thermalLabel={open.kind === "glass" ? sc.uValue : sc.rcValue}
              thermal={selectedThermal}
              meter={meterFor(open, draft)}
              tiles={[
                ...(selectedThickness ? [{ label: sc.thickness, value: selectedThickness }] : []),
                ...(hasArea ? [{ label: sc.surface, value: `${int(open.area ?? 0)} m²` }] : []),
              ]}
            />
            {open.kind === "insulation" ? (
              <InsulationCards
                legend={sc.question}
                value={draft}
                onChange={setDraft}
                options={Object.keys(open.options).map((value) => ({
                  value,
                  label: open.labels[value],
                  thermal: thermalValue(f, open.kind, value, calc.building),
                  thickness: thicknessLabel(open.kind, value, calc.building),
                  mm: value in calc.building.rc ? insulationThicknessMm(value as InsulationLevel, calc.building) : undefined,
                  badge: value === open.assumed ? sc.assumption : undefined,
                }))}
              />
            ) : (
              <OptionCards
                legend={sc.question}
                value={draft}
                onChange={setDraft}
                options={Object.keys(open.options).map((value) => ({
                  value,
                  label: open.labels[value],
                  sub: thermalValue(f, open.kind, value, calc.building),
                  badge: value === open.assumed ? sc.assumption : undefined,
                }))}
                minWidth={220}
              />
            )}
            {draft !== open.assumed ? (
              <Note>
                <span className="flex flex-col gap-1">
                  <span className="font-semibold">{sc.deviates}</span>
                  <span>{sc.assumedWas(open.labels[open.assumed])}</span>
                  <button
                    type="button"
                    onClick={() => setDraft(open.assumed)}
                    className="-ml-1 min-h-11 self-start px-1 font-semibold underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {sc.backToAssumption}
                  </button>
                </span>
              </Note>
            ) : (
              selected.status !== "none" && <p className={hintClass}>{open.note}</p>
            )}
          </>
        )}
      </DetailDialog>

      <DetailDialog open={openField === "panels"} onOpenChange={(v) => !v && close()} title={sc.solar} onConfirm={confirmPanels}>
        <div className="flex flex-col gap-4">
          <Summary label={sc.panelsCount(draftPanels)} status={draftPanels > 0 ? "good" : "poor"} />
          <p className={hintClass}>{sc.panelsIntro}</p>
        </div>
        <Stepper label={sc.panelsOnRoof} value={draftPanels} onChange={setDraftPanels} min={0} max={40} decLabel={sc.fewerPanels} incLabel={sc.morePanels} />
      </DetailDialog>
    </div>
  );
}

/** Position of the chosen option on its scale (insulation and glass only; "niet aanwezig" has none). */
function meterFor(row: Row, value: string) {
  if (row.kind === "installation") return undefined;
  const scale = Object.keys(row.options).filter((key) => row.options[key] !== "none");
  const index = scale.indexOf(value);
  return index < 0 ? undefined : { level: index + 1, total: scale.length };
}

/** The dark summary at the top of a building-part dialog: the chosen option, its Rc/U value and facts. */
function PartSummary({
  eyebrow,
  label,
  status,
  thermalLabel,
  thermal,
  meter,
  tiles,
}: {
  eyebrow: string;
  label: string;
  status: ScoreStatus;
  thermalLabel: string;
  thermal?: string;
  meter?: { level: number; total: number };
  tiles: { label: string; value: string }[];
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-5 rounded-[20px] bg-ink p-5 text-surface sm:p-7">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-semibold tracking-[0.12em] text-panel-muted uppercase">{eyebrow}</span>
          <span className="font-display text-xl leading-tight font-semibold tracking-[-0.02em] text-white sm:text-2xl">{label}</span>
          <span className="flex items-center gap-2 text-sm text-panel-muted">
            <span className={`size-2 flex-none rounded-full ${statusDots[status]}`} />
            {t.score.status[status]}
          </span>
        </div>
        {thermal && (
          <div className="flex flex-none flex-col items-end gap-2">
            <span className="text-[13px] text-panel-muted">{thermalLabel}</span>
            <span className="font-display text-[40px] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-accent sm:text-[56px]">{thermal}</span>
            {meter && (
              <span role="img" aria-label={t.score.levelOf(meter.level, meter.total)} className="flex gap-1">
                {Array.from({ length: meter.total }, (_, i) => (
                  <span key={i} className={`h-1.5 w-4 rounded-full transition-colors sm:w-5 ${i < meter.level ? "bg-accent" : "bg-panel-line"}`} />
                ))}
              </span>
            )}
          </div>
        )}
      </div>
      {tiles.length > 0 && (
        <dl className={`grid gap-px overflow-hidden rounded-2xl bg-panel-line ${tiles.length > 1 ? "grid-cols-2" : ""}`}>
          {tiles.map((tile) => (
            <div key={tile.label} className="flex flex-col gap-1 bg-panel px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:py-3.5">
              <dt className="text-sm text-panel-muted">{tile.label}</dt>
              <dd className="font-display text-lg font-semibold tracking-[-0.02em] text-white sm:text-xl">{tile.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

type InsulationOption = { value: string; label: string; thermal?: string; thickness?: string; mm?: number; badge?: string };

/** Insulation choices as cards with a scaled wall section; a swipeable row on phones. */
function InsulationCards({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string;
  value: string;
  onChange: (value: string) => void;
  options: InsulationOption[];
}) {
  const id = useId();
  const maxMm = Math.max(1, ...options.map((o) => o.mm ?? 0));
  return (
    <div>
      <p id={id} className={`${questionClass} mb-1.5`}>
        {legend}
      </p>
      <RadioGroup.Root
        aria-labelledby={id}
        value={value}
        onValueChange={onChange}
        className={`-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pt-3.5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:overflow-visible sm:px-0 ${options.length > 5 ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            className="relative flex w-[112px] flex-none snap-start flex-col gap-3 rounded-2xl border-[1.5px] border-line bg-white px-3 pt-4 pb-3.5 text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:border-ink data-[state=checked]:shadow-[0_0_0_1px_var(--color-ink),0_8px_24px_-12px_var(--color-shadow)] sm:w-auto"
          >
            {option.badge && (
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-brand-soft px-2.5 text-xs leading-5 font-semibold whitespace-nowrap text-brand">
                {option.badge}
              </span>
            )}
            <WallSection width={option.mm === undefined ? undefined : Math.round((option.mm / maxMm) * 44)} />
            <span className="flex flex-col gap-1">
              <span className="text-sm leading-tight font-semibold text-ink">{option.label}</span>
              {option.thermal && <span className="text-[13px] leading-snug text-muted">{option.thermal}</span>}
              {option.thickness && <span className="text-[13px] leading-snug text-muted">{option.thickness}</span>}
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}

/** Inner wall, insulation layer (to scale) and outer brick; empty when the part is absent. */
function WallSection({ width }: { width?: number }) {
  return (
    <span aria-hidden className="flex h-[72px] justify-center rounded-[10px] bg-surface py-2">
      {width !== undefined && (
        <>
          <span className="w-3 bg-line-mid" />
          <span
            className="bg-[repeating-linear-gradient(135deg,var(--color-brand-soft)_0_4px,var(--color-brand)_4px_5.5px)] transition-[width] duration-300"
            style={{ width }}
          />
          <span className="w-[18px] bg-[repeating-linear-gradient(0deg,var(--color-line)_0_10px,var(--color-white)_10px_11.5px)]" />
        </>
      )}
    </span>
  );
}

function Summary({ label, status }: { label: string; status: ScoreStatus }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1">
      <span className="font-display text-lg font-semibold text-ink">{label}</span>
      <span className="flex items-center gap-2 text-sm text-muted-strong">
        <span className={`size-2.5 flex-none rounded-full ${statusDots[status]}`} />
        {t.score.status[status]}
      </span>
    </div>
  );
}

const rowClass =
  "flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl border-[1.5px] border-line bg-white px-[18px] py-3 text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function RowGroup({ title, rows, onOpen }: { title: string; rows: Row[]; onOpen: (row: Row) => void }) {
  const t = useT();
  return (
    <section>
      <h2 className={`${questionClass} mb-3.5`}>{title}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
        {rows.map((row) => {
          return (
            <li key={row.field}>
              <button type="button" onClick={() => onOpen(row)} className={rowClass}>
                <span className={`size-2.5 flex-none rounded-full ${statusDots[row.options[row.value]]}`} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15px] font-semibold text-ink">{t.score.parts[row.field]}</span>
                  <span className={hintClass}>{row.labels[row.value]}</span>
                </span>
                <span className="text-sm font-semibold text-brand">{t.common.edit}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
