import type { EnergieLabel } from "~/lib/energielabel";

/** The `--color-label-*` token (app.css) per class. */
export const labelToken: Record<EnergieLabel, string> = {
  "A++++": "--color-label-a4",
  "A+++": "--color-label-a3",
  "A++": "--color-label-a2",
  "A+": "--color-label-a1",
  A: "--color-label-a",
  B: "--color-label-b",
  C: "--color-label-c",
  D: "--color-label-d",
  E: "--color-label-e",
  F: "--color-label-f",
  G: "--color-label-g",
};

/** Filled swatch per label; full class names so Tailwind sees them. */
export const labelFill: Record<EnergieLabel, string> = {
  "A++++": "border-label-a4 bg-label-a4 text-white",
  "A+++": "border-label-a3 bg-label-a3 text-white",
  "A++": "border-label-a2 bg-label-a2 text-white",
  "A+": "border-label-a1 bg-label-a1 text-white",
  A: "border-label-a bg-label-a text-white",
  B: "border-label-b bg-label-b text-ink",
  C: "border-label-c bg-label-c text-ink",
  D: "border-label-d bg-label-d text-ink",
  E: "border-label-e bg-label-e text-ink",
  F: "border-label-f bg-label-f text-ink",
  G: "border-label-g bg-label-g text-white",
};
