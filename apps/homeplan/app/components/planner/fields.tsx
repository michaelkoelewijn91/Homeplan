import type { FormError } from "@sustainability/model";
import { Label, RadioGroup, Slider } from "radix-ui";
import { useId } from "react";

import { useT } from "~/i18n/context";
import { AnimatedText, useChangeCount } from "./AnimatedText";
import { CheckIcon, type IconComponent, InfoIcon, MinusIcon, PlusIcon, WarningIcon } from "./icons";

export function StepHeading({ eyebrow, title, children }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-xs font-semibold tracking-[0.12em] text-brand uppercase">{eyebrow}</p>
      <h1 className="font-display text-3xl leading-[1.08] font-semibold tracking-[-0.025em] text-ink sm:text-[40px]">
        {title}
      </h1>
      {children && <p className="max-w-[56ch] text-[17px] leading-relaxed text-muted-strong">{children}</p>}
    </div>
  );
}

export const questionClass = "text-[15px] font-semibold text-ink";
export const hintClass = "text-[13px] leading-normal text-muted";
/** The shape of the Ecoscope overzicht stat card (rounded, soft shadow); the colour comes from the tenant. */
export const statCardClass = "rounded-xl shadow-sm";
const valueClass = "font-display text-[28px] leading-none font-semibold tracking-[-0.02em] text-ink";
const unitClass = "ml-1 font-sans text-sm font-medium tracking-normal text-muted";

/** Count-up length for values that follow a slider: short, so the number keeps up with the thumb. */
export const sliderDuration = 350;

type Option<V extends string> = { value: V; label: string; sub?: string; price?: string; badge?: string };

export function OptionCards<V extends string>({
  legend,
  value,
  onChange,
  options,
  minWidth = 150,
  large = false,
}: {
  legend: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly Option<V>[];
  minWidth?: number;
  large?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <p id={id} className={`${questionClass} mb-3.5`}>
        {legend}
      </p>
      <RadioGroup.Root
        aria-labelledby={id}
        value={value}
        onValueChange={(v) => onChange(v as V)}
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${minWidth}px, 1fr))` }}
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            className="flex min-h-11 flex-col items-start gap-1.5 rounded-2xl border-[1.5px] border-line bg-white p-[18px] text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:border-ink data-[state=checked]:shadow-[0_0_0_1px_var(--color-ink),0_8px_24px_-12px_var(--color-shadow)]"
          >
            <span className={`font-semibold text-ink ${large ? "text-[17px]" : "text-[15px]"}`}>{option.label}</span>
            {option.badge && <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted-strong">{option.badge}</span>}
            {option.sub &&<span className="text-[13px] leading-snug text-muted">{option.sub}</span>}
            {option.price && <span className="mt-2 text-[13px] font-semibold text-brand">{option.price}</span>}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}

export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  display,
  unit,
  scale,
  large = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  display?: string;
  unit?: string;
  scale?: [string, string];
  large?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <span className={questionClass}>{label}</span>
        <span className={valueClass} style={large ? { fontSize: 40 } : undefined}>
          <AnimatedText value={display ?? String(value)} duration={sliderDuration} />
          {unit && <span className={unitClass}>{unit}</span>}
        </span>
      </div>
      <Slider.Root
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        data-no-sheet-swipe
        className="relative flex h-7 w-full touch-none items-center select-none"
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-line">
          <Slider.Range className="absolute h-full rounded-full bg-brand" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={label}
          className="block size-6 rounded-full border-2 border-brand bg-white shadow transition focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        />
      </Slider.Root>
      {scale && (
        <div className={`flex justify-between ${hintClass}`}>
          <span>{scale[0]}</span>
          <span>{scale[1]}</span>
        </div>
      )}
    </div>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  decLabel,
  incLabel,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  decLabel: string;
  incLabel: string;
  hint?: string;
}) {
  const id = useId();
  const btn =
    "grid size-11 place-items-center rounded-full bg-surface text-ink transition hover:bg-line-soft disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand";
  return (
    <div>
      <p id={id} className={`${questionClass} mb-3.5`}>
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-line bg-white p-1">
        <button type="button" className={btn} aria-label={decLabel} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <MinusIcon size={16} />
        </button>
        <span aria-live="polite" className={`${valueClass} min-w-14 text-center !text-2xl`}>
          {value}
        </span>
        <button type="button" className={btn} aria-label={incLabel} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          <PlusIcon size={16} />
        </button>
      </div>
      {hint && <p className={`${hintClass} mt-2.5`}>{hint}</p>}
    </div>
  );
}

export function TextInput({
  label,
  hint,
  error,
  prefix,
  labelClassName = `${questionClass} mb-3.5 block`,
  className = "",
  ...props
}: React.ComponentProps<"input"> & { label: string; hint?: string; error?: string; prefix?: string; labelClassName?: string }) {
  const id = useId();
  const t = useT();
  // Schema messages are keys (see formErrors in @sustainability/model).
  const errorText = error && (t.errors[error as FormError] ?? error);
  return (
    <div className={className}>
      <Label.Root htmlFor={id} className={labelClassName}>
        {label}
      </Label.Root>
      <div
        className={`flex h-14 items-center gap-2 rounded-[14px] border-[1.5px] bg-white px-4 transition focus-within:border-ink ${error ? "border-danger" : "border-line"}`}
      >
        {prefix && <span className="text-[15px] font-medium text-muted">{prefix}</span>}
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-w-0 flex-1 bg-transparent text-[17px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-muted"
          {...props}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-[13px] font-medium text-danger">
          {errorText}
        </p>
      ) : (
        hint && <p className={`${hintClass} mt-2`}>{hint}</p>
      )}
    </div>
  );
}

export function MoneyInput(props: React.ComponentProps<"input"> & { label: string; hint?: string; error?: string; labelClassName?: string }) {
  return <TextInput type="number" prefix="€" {...props} />;
}

/** A stat tile: tenant-tinted card with an icon badge (accent on brand, like the Bouwperiode card), small label and big value. */
export const statTileClass = `group flex min-w-0 flex-col gap-2.5 bg-brand-soft px-5 py-4 ${statCardClass}`;
export const statValueClass = "font-display text-xl leading-tight font-bold tracking-tight break-words text-ink";

/**
 * The icon pops in when the tile appears, gives a little bump each time `watch` (the tile's value) changes,
 * and tilts on hover/press of its tile (`group`, see statTileClass).
 */
export function StatLabel({
  icon: Icon,
  watch,
  animate = true,
  children,
}: {
  icon?: IconComponent;
  watch?: unknown;
  animate?: boolean;
  children: React.ReactNode;
}) {
  const changes = useChangeCount(watch);
  return (
    <span className="flex items-center gap-2 text-[13px] font-medium text-muted-strong">
      {Icon && (
        <span
          key={changes}
          className={`grid size-7 flex-none place-items-center rounded-full bg-brand text-accent ${
            !animate
              ? ""
              : `transition-transform duration-500 ease-smooth group-hover:scale-110 group-hover:-rotate-8 group-active:scale-95 motion-reduce:transition-none ${
                  changes ? "motion-safe:animate-icon-bump" : "motion-safe:animate-icon-in"
                }`
          }`}
        >
          <Icon size={15} />
        </span>
      )}
      {children}
    </span>
  );
}

/** A value that counts or slides to its new value when it changes (strings only; other content renders as is). */
export function StatValue({ value }: { value: React.ReactNode }) {
  return typeof value === "string" ? <AnimatedText value={value} /> : value;
}

/** `animate={false}`: a plain tile, without icon motion or counting values. */
export function Stat({ label, value, icon, animate = true }: { label: string; value: React.ReactNode; icon?: IconComponent; animate?: boolean }) {
  return (
    <div className={statTileClass}>
      <StatLabel icon={icon} watch={typeof value === "string" ? value : undefined} animate={animate}>
        {label}
      </StatLabel>
      <span className={statValueClass}>{animate ? <StatValue value={value} /> : value}</span>
    </div>
  );
}

const noteStyles = {
  info: { Icon: InfoIcon, className: "border-notice-line bg-notice text-notice-ink" },
  warning: { Icon: WarningIcon, className: "border-notice-line bg-notice text-notice-ink" },
  success: { Icon: CheckIcon, className: "border-success-line bg-success-soft text-success-ink" },
};

export function Note({ kind = "info", children }: { kind?: keyof typeof noteStyles; children: React.ReactNode }) {
  const { Icon, className } = noteStyles[kind];
  return (
    <div className={`flex items-start gap-3 rounded-[14px] border px-4 py-3.5 text-sm leading-normal ${className}`}>
      <Icon size={20} className="mt-px flex-none" />
      <span>{children}</span>
    </div>
  );
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-[20px] border border-line-soft bg-white p-6 ${className}`}>{children}</div>;
}
