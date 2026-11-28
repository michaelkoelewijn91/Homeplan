import type { HomePlanInput } from "@sustainability/model";
import { useEffect, useRef } from "react";

import type { HousePart } from "~/components/planner/steps/types";
import { useT } from "~/i18n/context";
import type { Messages } from "~/i18n/messages";
import { useTenant } from "~/tenants/context";
import type { HouseWorld } from "./house-world";

function caption(t: Messages, step: number, input: HomePlanInput) {
  switch (step) {
    case 0:
    case 1:
      return t.homeTypes[input.type].label;
    case 2:
      return t.house.residents(input.persons);
    case 3:
      return t.house.current;
    case 4:
      return t.house.improved;
    default:
      return t.house.plan;
  }
}

/** `step` is the fixed index in allSteps (drives the camera presets); `label` is shown in the badge. */
export function HouseViewer({
  step,
  position,
  label,
  input,
  floors,
  focus = null,
}: {
  step: number;
  position: number;
  label: string;
  input: HomePlanInput;
  /** Bouwlagen from the address lookup (3DBAG), when found. */
  floors?: number;
  focus?: HousePart | null;
}) {
  const t = useT();
  const { colors: themeColors, houseColor } = useTenant().theme;
  const colors = { accent: themeColors.accent, brand: themeColors.brand, house: houseColor };
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HouseWorld | null>(null);
  const latest = useRef({ step, input, floors, colors, focus });
  useEffect(() => {
    latest.current = { step, input, floors, colors, focus };
  });

  // Three.js only runs in the browser, so load it after hydration.
  useEffect(() => {
    let disposed = false;
    void import("./house-world").then(({ HouseWorld }) => {
      if (disposed || !containerRef.current) return;
      const world = new HouseWorld(containerRef.current, latest.current.colors);
      world.setState({ ...latest.current.input, floors: latest.current.floors });
      world.setStep(latest.current.step);
      world.setFocus(latest.current.focus);
      worldRef.current = world;
    });
    return () => {
      disposed = true;
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  const { type, solarOn, panels, battery, ev, home, hp, roofKind } = input;
  useEffect(() => {
    worldRef.current?.setState({ type, solarOn, panels, battery, ev, home, hp, roofKind, floors });
  }, [type, solarOn, panels, battery, ev, home, hp, roofKind, floors]);

  useEffect(() => {
    worldRef.current?.setStep(step);
  }, [step]);

  useEffect(() => {
    worldRef.current?.setFocus(focus);
  }, [focus]);

  return (
    <div className="relative h-[300px] overflow-hidden rounded-[28px] border border-line-soft bg-[radial-gradient(120%_90%_at_50%_10%,white_0%,var(--color-surface)_70%)] sm:h-[340px]">
      <div ref={containerRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 rounded-full bg-ink/90 py-1.5 pr-3.5 pl-2 text-xs font-medium text-white backdrop-blur">
        <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-contrast">
          {position}
        </span>
        <span className="text-muted-soft">{label}</span>
        <span aria-live="polite">{caption(t, step, input)}</span>
      </div>
      <span className="pointer-events-none absolute right-4 bottom-3 text-[11px] text-muted">{t.house.dragToRotate}</span>
    </div>
  );
}
