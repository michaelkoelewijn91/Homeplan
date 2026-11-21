// Homeplan planner components — props as in app/components/planner (main@45d0556).
// Global: window.Homeplan. Needs React 18+ and ReactDOM on window, and components/bundle.css.
import type { ReactNode, ComponentProps } from "react";

type Option<V extends string> = { value: V; label: string; sub?: string; price?: string };
type EnergyLabel = "A" | "B" | "C" | "D" | "E" | "F" | "G";

export interface StepHeadingProps { eyebrow: string; title: ReactNode; children?: ReactNode }
export interface OptionCardsProps<V extends string = string> { legend: string; value: V; onChange: (value: V) => void; options: readonly Option<V>[]; /** grid column min width, default 150 */ minWidth?: number; /** 17px labels */ large?: boolean }
export interface SegmentedProps { label: string; value: boolean; onChange: (value: boolean) => void; yesLabel: string; noLabel: string }
export interface RangeFieldProps { label: string; value: number; onChange: (value: number) => void; min: number; max: number; step: number; /** formatted value, e.g. Homeplan.int(v) */ display?: string; unit?: string; /** captions at both ends */ scale?: [string, string]; /** 40px value */ large?: boolean }
export interface StepperProps { label: string; value: number; onChange: (value: number) => void; min: number; max: number; decLabel: string; incLabel: string; hint?: string }
export type TextInputProps = ComponentProps<"input"> & { label: string; hint?: string; error?: string; prefix?: string; labelClassName?: string };
export type MoneyInputProps = ComponentProps<"input"> & { label: string; hint?: string; error?: string; labelClassName?: string };
export interface StatProps { label: string; value: string }
export interface NoteProps { kind?: "info" | "warning"; children: ReactNode }
export interface CardProps { className?: string; children: ReactNode }
export interface StepNavProps { steps: readonly { id: string; label: string }[]; current: number; maxReached: number; onSelect: (step: number) => void }
export interface EnergyLabelPickerProps { value: EnergyLabel | "unknown"; onChange: (value: EnergyLabel | "unknown") => void }
export interface LiveEstimateProps { plan: { yearlySavings: number; costNow: number; costAfter: number; afterRatio: number; netInvestment: number; paybackYears: number | null; co2Reduction: number; gasLeft: number; measures: { key: string; name: string; savings: number }[] } }
export interface BrandLogoProps { brand: { name: string; logo: { src: string; alt: string; height: number } | null; showName: boolean } }

export declare function StepHeading(props: StepHeadingProps): JSX.Element;
export declare function OptionCards<V extends string>(props: OptionCardsProps<V>): JSX.Element;
export declare function Segmented(props: SegmentedProps): JSX.Element;
export declare function RangeField(props: RangeFieldProps): JSX.Element;
export declare function Stepper(props: StepperProps): JSX.Element;
export declare function TextInput(props: TextInputProps): JSX.Element;
export declare function MoneyInput(props: MoneyInputProps): JSX.Element;
export declare function Stat(props: StatProps): JSX.Element;
export declare function Note(props: NoteProps): JSX.Element;
export declare function Card(props: CardProps): JSX.Element;
export declare function StepNav(props: StepNavProps): JSX.Element;
export declare function EnergyLabelPicker(props: EnergyLabelPickerProps): JSX.Element;
export declare function LiveEstimate(props: LiveEstimateProps): JSX.Element;
export declare function BrandLogo(props: BrandLogoProps): JSX.Element;

type IconProps = { size?: number; className?: string };
export declare const icons: Record<"LogoIcon" | "MinusIcon" | "PlusIcon" | "ChevronLeftIcon" | "ChevronRightIcon" | "CheckIcon" | "InfoIcon" | "WarningIcon" | "SearchIcon" | "SpinnerIcon", (p: IconProps) => JSX.Element>;
/** nl-NL formatters from app/lib/format.ts */
export declare function euro(value: number): string;
export declare function int(value: number): string;
export declare function percent(ratio: number): string;
export declare function years(value: number | null): string;
