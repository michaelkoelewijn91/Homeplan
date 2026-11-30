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
  type CookingType,
  type GlassType,
  type HeatingType,
  type InsulationLevel,
  type ScoreStatus,
  type HomePlan,
  type HomePlanInput,
  type VentilationType,
} from "@sustainability/model";
import { RadioGroup } from "radix-ui";
import { useId, useState } from "react";
import { useFormContext } from "react-hook-form";

import { useFormat, useT } from "~/i18n/context";
import type { Messages } from "~/i18n/messages";
import type { Format } from "~/lib/format";
import { usePlanModel } from "~/tenants/context";
import { AnimatedText } from "../AnimatedText";
import { DetailDialog } from "../DetailDialog";
import { LabelBadge, statusDots } from "../EnergyLabelPicker";
import { hintClass, Note, questionClass, Stat, StepHeading, Stepper } from "../fields";
import { BoltIcon, EuroIcon, FlameIcon, LeafIcon, ShieldIcon, SunIcon } from "../icons";
import {
  CookingIllustration,
  GlassSection,
  HeatingIllustration,
  ShowerIllustration,
  VentilationIllustration,
  WallSection,
} from "../part-illustrations";
import type { HousePart, StepProps } from "./types";

/** Value → status of an option; its label comes from `labels`. */
type OptionMap = Record<string, ScoreStatus>;
type Field = Exclude<keyof BuildingInput, "roofKind" | "existingPanels">;
type Row = {
  field: Field;
  value: string;
  assumed: string;
  options: OptionMap;
  labels: Record<string, string>;
  note: string;
  part?: HousePart;
  area?: number;
};

const yesNo: OptionMap = { no: "poor", yes: "good" };

const toOption = (field: Field, value: string): string | boolean => (field === "showerRecovery" ? value === "yes" : value);

type Tile = { label: string; value: string };
/** What the dialog shows for one option: its key value, card lines, summary tiles and illustration. */
type Facts = { key?: Tile; details: string[]; tiles: Tile[]; illustration: React.ReactNode };

const glassPanes: Record<GlassType, number> = { single: 1, double: 2, hrpp: 2, triple: 3 };
const heatingSource = { boiler: "gas", hybrid: "mixed", heatPump: "electric" } as const;

/**
 * Display facts per option, straight from the tenant's calculation numbers (nothing is recalculated):
 * Rc/thickness for insulation, U/panes for glass, gas share for heating, heat loss for ventilation, …
 */
function optionFacts(t: Messages, f: Format, calc: CalcConfig, field: Field, value: string, maxMm: number): Facts {
  const sc = t.score;
  const b = calc.building;
  if (field === "facade" || field === "floor" || field === "pitchedRoof" || field === "flatRoof") {
    if (!(value in b.rc)) return { details: [], tiles: [], illustration: <WallSection /> };
    const mm = insulationThicknessMm(value as InsulationLevel, b);
    const thickness = mm === 0 ? "0 mm" : `≈ ${mm} mm`;
    const rc = `Rc ${f.decimal1(b.rc[value as InsulationLevel])}`;
    return {
      key: { label: sc.rcValue, value: rc },
      details: [rc, thickness],
      tiles: [{ label: sc.thickness, value: thickness }],
      illustration: <WallSection width={Math.round((mm / Math.max(1, maxMm)) * 44)} />,
    };
  }
  if (field === "glassGround" || field === "glassUpper") {
    const glass = value as GlassType;
    const u = `U ${f.decimal1(b.glassU[glass])}`;
    const panes = sc.panesCount(glassPanes[glass]);
    return {
      key: { label: sc.uValue, value: u },
      details: [u, panes],
      tiles: [{ label: sc.panes, value: panes }],
      illustration: <GlassSection panes={glassPanes[glass]} coated={glass === "hrpp" || glass === "triple"} />,
    };
  }
  if (field === "heating") {
    const heating = value as HeatingType;
    const hp = calc.heatPump;
    const share = f.percent(heating === "boiler" ? 1 : heating === "hybrid" ? 1 - hp.hybridGasShare : 0);
    const efficiency =
      heating === "boiler" ? f.percent(calc.energy.boilerEfficiency) : sc.cop(f.decimal1(heating === "hybrid" ? hp.hybridCop : hp.fullCop));
    return {
      key: { label: sc.gasShare, value: share },
      details: [sc.onGas(share), heating === "boiler" ? `${sc.efficiency} ${efficiency}` : efficiency],
      tiles: [
        { label: sc.source, value: sc.sources[heatingSource[heating]] },
        { label: sc.efficiency, value: efficiency },
      ],
      illustration: <HeatingIllustration type={heating} />,
    };
  }
  if (field === "ventilation") {
    const v = b.ventilation[value as VentilationType];
    const loss = f.percent(v.heatFactor);
    const kwh = sc.kwhPerYear(f.int(v.kwh));
    return {
      key: { label: sc.heatLoss, value: loss },
      details: [sc.heatLossShare(loss), kwh],
      tiles: [{ label: sc.fanPower, value: kwh }],
      illustration: <VentilationIllustration type={value as VentilationType} />,
    };
  }
  if (field === "cooking") {
    const gas = value === "gas";
    const use = gas ? `${f.int(b.cookingM3)} m³` : `${f.int(b.electricCookingKwh)} kWh`;
    return {
      key: { label: sc.usePerYear, value: use },
      details: [gas ? sc.gasPerYear(f.int(b.cookingM3)) : sc.kwhPerYear(f.int(b.electricCookingKwh))],
      tiles: [{ label: sc.source, value: gas ? sc.sources.gas : sc.sources.electric }],
      illustration: <CookingIllustration type={value as CookingType} />,
    };
  }
  // showerRecovery
  const saving = f.percent(value === "yes" ? b.showerRecoverySaving : 0);
  return {
    key: { label: sc.hotWaterSaving, value: saving },
    details: [sc.saves(saving)],
    tiles: [],
    illustration: <ShowerIllustration recovery={value === "yes"} />,
  };
}

function rows(t: Messages, plan: HomePlan) {
  const b = plan.building;
  const a = plan.assumed;
  const n = t.score.notes;
  const l = t.building;
  const apartment = plan.input.type === "apartment";
  const insulation: Row[] = [
    { field: "facade", value: b.facade, assumed: a.facade, options: insulationLevels, labels: l.insulation, note: n.insulation, part: "facade", area: plan.areas.facade },
    { field: "glassGround", value: b.glassGround, assumed: a.glassGround, options: glassTypes, labels: l.glass, note: n.glass, part: "glass", area: plan.areas.glassGround },
    ...(apartment
      ? []
      : ([
          { field: "glassUpper", value: b.glassUpper, assumed: a.glassUpper, options: glassTypes, labels: l.glass, note: n.glass, part: "glass", area: plan.areas.glassUpper },
          { field: "floor", value: b.floor, assumed: a.floor, options: roofLevels, labels: l.insulation, note: n.insulation, part: "floor", area: plan.areas.floor },
          { field: "pitchedRoof", value: b.pitchedRoof, assumed: a.pitchedRoof, options: roofLevels, labels: l.insulation, note: n.insulation, part: "roof", area: plan.areas.pitchedRoof },
          { field: "flatRoof", value: b.flatRoof, assumed: a.flatRoof, options: roofLevels, labels: l.insulation, note: n.insulation, part: "roof", area: plan.areas.flatRoof },
        ] satisfies Row[])),
  ];
  const installations: Row[] = [
    { field: "heating", value: b.heating, assumed: a.heating, options: heatingTypes, labels: l.heating, note: n.heating },
    { field: "ventilation", value: b.ventilation, assumed: a.ventilation, options: ventilationTypes, labels: l.ventilation, note: n.ventilation },
    { field: "cooking", value: b.cooking, assumed: a.cooking, options: cookingTypes, labels: l.cooking, note: n.cooking },
    { field: "showerRecovery", value: b.showerRecovery ? "yes" : "no", assumed: a.showerRecovery ? "yes" : "no", options: yesNo, labels: l.showerRecovery, note: n.showerRecovery },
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
  const maxMm = open ? Math.max(...Object.keys(open.options).map((v) => (v in calc.building.rc ? insulationThicknessMm(v as InsulationLevel, calc.building) : 0))) : 0;
  const factsFor = (field: Field, value: string) => optionFacts(t, f, calc, field, value, maxMm);
  const selectedFacts = open && selected ? factsFor(open.field, draft) : undefined;
  const hasArea = (open?.area ?? 0) > 0;
  const panelsKwp = draftPanels * calc.solar.panelKwp;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={sc.eyebrow} title={sc.title}>
        {sc.intro}
      </StepHeading>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3" aria-label={sc.current}>
        <Stat animate={false} icon={ShieldIcon} label={t.energyLabel.title} value={<LabelBadge label={plan.label} />} />
        <Stat animate={false} icon={EuroIcon} label={sc.energyCost} value={euro(plan.current.cost)} />
        <Stat animate={false} icon={FlameIcon} label={sc.gas} value={`${int(plan.current.gas)} m³`} />
        <Stat animate={false} icon={BoltIcon} label={sc.electricity} value={`${int(plan.current.elec)} kWh`} />
        <Stat animate={false} icon={SunIcon} label={sc.production} value={`${int(plan.current.production)} kWh`} />
        <Stat animate={false} icon={LeafIcon} label={sc.co2} value={`${int(plan.current.co2)} kg`} />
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
        {open && selected && selectedFacts && (
          <>
            <PartSummary
              eyebrow={sc.yours(sc.parts[open.field].toLowerCase())}
              label={selected.label}
              status={selected.status}
              keyFact={selectedFacts.key}
              meter={meterFor(calc, open, draft)}
              tiles={[...selectedFacts.tiles, ...(hasArea ? [{ label: sc.surface, value: `${int(open.area ?? 0)} m²` }] : [])]}
            />
            <ChoiceCards
              legend={sc.question}
              value={draft}
              onChange={setDraft}
              options={Object.keys(open.options).map((value) => {
                const facts = factsFor(open.field, value);
                return {
                  value,
                  label: open.labels[value],
                  details: facts.details,
                  illustration: facts.illustration,
                  badge: value === open.assumed ? sc.assumption : undefined,
                };
              })}
            />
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
        <PartSummary
          eyebrow={sc.yours(sc.solar.toLowerCase())}
          label={sc.panelsCount(draftPanels)}
          status={draftPanels > 0 ? "good" : "poor"}
          keyFact={{ label: sc.power, value: sc.kwp(f.decimal1(panelsKwp)) }}
          tiles={[
            { label: sc.yield, value: sc.kwhPerYear(`≈ ${int(panelsKwp * calc.solar.yieldPerKwp[plan.input.orient])}`) },
            { label: sc.roofArea, value: `≈ ${int(draftPanels * calc.solar.panelAreaM2)} m²` },
          ]}
        />
        <Stepper label={sc.panelsOnRoof} value={draftPanels} onChange={setDraftPanels} min={0} max={40} decLabel={sc.fewerPanels} incLabel={sc.morePanels} />
        <p className={hintClass}>{sc.panelsIntro}</p>
      </DetailDialog>
    </div>
  );
}

/**
 * Position of the chosen option on its scale ("niet aanwezig" has none). Ventilation ranks by heat loss, so
 * systems that lose the same share share a level; douche-wtw is yes/no and gets no meter.
 */
function meterFor(calc: CalcConfig, row: Row, value: string) {
  if (row.field === "showerRecovery") return undefined;
  const scale = Object.keys(row.options).filter((key) => row.options[key] !== "none");
  if (row.field === "ventilation") {
    const loss = (key: string) => calc.building.ventilation[key as VentilationType].heatFactor;
    const levels = [...new Set(scale.map(loss))].sort((a, b) => b - a);
    return { level: levels.indexOf(loss(value)) + 1, total: levels.length };
  }
  const index = scale.indexOf(value);
  return index < 0 ? undefined : { level: index + 1, total: scale.length };
}

/** The dark summary at the top of a step 4 dialog: the chosen option, its key value, level and facts. */
function PartSummary({
  eyebrow,
  label,
  status,
  keyFact,
  meter,
  tiles,
}: {
  eyebrow: string;
  label: string;
  status: ScoreStatus;
  keyFact?: Tile;
  meter?: { level: number; total: number };
  tiles: Tile[];
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-5 rounded-[20px] bg-ink p-5 text-surface sm:p-7">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-semibold tracking-[0.12em] text-panel-muted uppercase">{eyebrow}</span>
          <span className="font-display text-xl leading-tight font-semibold tracking-[-0.02em] text-white sm:text-2xl">
            <AnimatedText value={label} />
          </span>
          <span className="flex items-center gap-2 text-sm text-panel-muted">
            <span className={`size-2 flex-none rounded-full ${statusDots[status]}`} />
            <AnimatedText value={t.score.status[status]} />
          </span>
        </div>
        {keyFact && (
          <div className="flex flex-none flex-col items-end gap-2">
            <span className="text-[13px] text-panel-muted">{keyFact.label}</span>
            <span
              className={`font-display leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-accent ${keyFact.value.length > 6 ? "text-[32px] sm:text-[44px]" : "text-[40px] sm:text-[56px]"}`}
            >
              <AnimatedText value={keyFact.value} />
            </span>
            {meter && (
              <span role="img" aria-label={t.score.levelOf(meter.level, meter.total)} className="flex gap-1">
                {Array.from({ length: meter.total }, (_, i) => (
                  <span key={i} className={`h-1.5 w-4 rounded-full transition-colors duration-500 ease-smooth sm:w-5 ${i < meter.level ? "bg-accent" : "bg-panel-line"}`} />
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
              <dd className="font-display text-lg font-semibold tracking-[-0.02em] text-white sm:text-xl">
                <AnimatedText value={tile.value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

type ChoiceOption = { value: string; label: string; details: string[]; illustration: React.ReactNode; badge?: string };

/** Up to four choices on one row; more wrap to rows of three (like the six insulation levels). */
const smCols: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" };

/** Illustrated choices; a swipeable row on phones (two choices sit side by side). */
function ChoiceCards({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string;
  value: string;
  onChange: (value: string) => void;
  options: ChoiceOption[];
}) {
  const id = useId();
  const swipe = options.length > 2;
  return (
    <div>
      <p id={id} className={`${questionClass} mb-1.5`}>
        {legend}
      </p>
      <RadioGroup.Root
        aria-labelledby={id}
        value={value}
        onValueChange={onChange}
        className={`gap-3 pt-3.5 pb-2 sm:grid ${smCols[options.length] ?? "sm:grid-cols-3"} ${
          swipe
            ? "-mx-6 flex snap-x snap-mandatory scroll-px-6 overflow-x-auto px-6 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0"
            : "grid grid-cols-2"
        }`}
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            className={`relative flex min-w-0 flex-col gap-3 rounded-2xl border-[1.5px] border-line bg-white px-3 pt-4 pb-3.5 text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:border-ink data-[state=checked]:shadow-[0_0_0_1px_var(--color-ink),0_8px_24px_-12px_var(--color-shadow)] ${
              swipe ? "w-[112px] flex-none snap-start sm:w-auto" : ""
            }`}
          >
            {option.badge && (
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-brand-soft px-2.5 text-xs leading-5 font-semibold whitespace-nowrap text-brand">
                {option.badge}
              </span>
            )}
            {option.illustration}
            <span className="flex flex-col gap-1">
              <span className="text-sm leading-tight font-semibold hyphens-auto text-ink">{option.label}</span>
              {option.details.map((detail) => (
                <span key={detail} className="text-[13px] leading-snug text-muted">
                  {detail}
                </span>
              ))}
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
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
