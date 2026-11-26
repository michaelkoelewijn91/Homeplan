import type { HomePlan } from "@sustainability/homescan";

/** A building part the 3D house can highlight. */
export type HousePart = "facade" | "roof" | "floor" | "glass";

export type StepProps = {
  plan: HomePlan;
  /** Goes to the next step after validating the current one. */
  onNext: () => void;
  onFocusPart: (part: HousePart | null) => void;
};
