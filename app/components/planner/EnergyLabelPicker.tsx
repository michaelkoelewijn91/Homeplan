import { RadioGroup } from "radix-ui";
import { useId } from "react";

import { energyLabels, type EnergyLabel } from "~/forms/home-plan";
import { questionClass } from "./fields";

// EU energy label colours; text colour picked per swatch for contrast (letters are large text).
// Official scale, deliberately not part of the tenant theme.
/* eslint-disable no-restricted-syntax */
const swatches: Record<EnergyLabel, string> = {
  A: "bg-[#00963F] text-white",
  B: "bg-[#4DB848] text-ink",
  C: "bg-[#BFD730] text-ink",
  D: "bg-[#FFF200] text-ink",
  E: "bg-[#FDB913] text-ink",
  F: "bg-[#F37021] text-ink",
  G: "bg-[#ED1C24] text-white",
};
/* eslint-enable no-restricted-syntax */

export function EnergyLabelPicker({
  value,
  onChange,
}: {
  value: EnergyLabel | "unknown";
  onChange: (value: EnergyLabel | "unknown") => void;
}) {
  const id = useId();
  return (
    <div>
      <p id={id} className={`${questionClass} mb-3.5`}>
        Energielabel
      </p>
      <RadioGroup.Root
        aria-labelledby={id}
        value={value}
        onValueChange={(v) => onChange(v as EnergyLabel | "unknown")}
        orientation="horizontal"
        className="flex flex-wrap items-center gap-2.5"
      >
        {energyLabels.map((label) => (
          <RadioGroup.Item
            key={label}
            value={label}
            aria-label={`Label ${label}`}
            className={`size-[52px] rounded-xl font-display text-xl font-bold transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:outline-3 data-[state=checked]:outline-offset-3 data-[state=checked]:outline-ink ${swatches[label]}`}
          >
            {label}
          </RadioGroup.Item>
        ))}
        <RadioGroup.Item
          value="unknown"
          className="h-[52px] rounded-xl border-[1.5px] border-dashed border-line-strong px-[18px] text-sm font-medium text-muted-strong transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:border-solid data-[state=checked]:border-ink data-[state=checked]:bg-white data-[state=checked]:text-ink"
        >
          Weet ik niet
        </RadioGroup.Item>
      </RadioGroup.Root>
    </div>
  );
}
