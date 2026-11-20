import { useEffect, useRef } from "react";

import { batteryOptions, heatPumps, homeTypes, type HomePlanInput } from "~/forms/home-plan";
import { useTenant } from "~/tenants/context";
import type { HouseWorld } from "./house-world";

function caption(step: number, input: HomePlanInput) {
  switch (step) {
    case 0:
      return homeTypes[input.type].label;
    case 1:
      return "Je huidige verbruik";
    case 2:
      return input.solarOn ? `${input.panels} zonnepanelen` : "Geen zonnepanelen";
    case 3:
      return input.battery > 0 ? `${batteryOptions.find((o) => o.value === input.battery)?.label} thuisbatterij` : "Geen batterij";
    case 4:
      return heatPumps[input.hp].label;
    case 5:
      return !input.ev ? "Geen elektrische auto" : input.home > 0 ? "Laadpaal aan huis" : "Laden onderweg";
    default:
      return "Jouw plan";
  }
}

/** `step` is the fixed index in allSteps (drives the camera presets); `label` is shown in the badge. */
export function HouseViewer({
  step,
  position,
  label,
  input,
}: {
  step: number;
  position: number;
  label: string;
  input: HomePlanInput;
}) {
  const { colors: themeColors, houseColor } = useTenant().theme;
  const colors = { accent: themeColors.accent, brand: themeColors.brand, house: houseColor };
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HouseWorld | null>(null);
  const latest = useRef({ step, input, colors });
  useEffect(() => {
    latest.current = { step, input, colors };
  });

  // Three.js only runs in the browser, so load it after hydration.
  useEffect(() => {
    let disposed = false;
    void import("./house-world").then(({ HouseWorld }) => {
      if (disposed || !containerRef.current) return;
      const world = new HouseWorld(containerRef.current, latest.current.colors);
      world.setState(latest.current.input);
      world.setStep(latest.current.step);
      worldRef.current = world;
    });
    return () => {
      disposed = true;
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  const { type, solarOn, panels, battery, ev, home, hp } = input;
  useEffect(() => {
    worldRef.current?.setState({ type, solarOn, panels, battery, ev, home, hp });
  }, [type, solarOn, panels, battery, ev, home, hp]);

  useEffect(() => {
    worldRef.current?.setStep(step);
  }, [step]);

  return (
    <div className="relative h-[300px] overflow-hidden rounded-[28px] border border-line-soft bg-[radial-gradient(120%_90%_at_50%_10%,white_0%,var(--color-surface)_70%)] sm:h-[340px]">
      <div ref={containerRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 rounded-full bg-ink/90 py-1.5 pr-3.5 pl-2 text-xs font-medium text-white backdrop-blur">
        <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-contrast">
          {position}
        </span>
        <span className="text-muted-soft">{label}</span>
        <span aria-live="polite">{caption(step, input)}</span>
      </div>
      <span className="pointer-events-none absolute right-4 bottom-3 text-[11px] text-muted">Sleep om te draaien</span>
    </div>
  );
}
