import type { Step } from "@sustainability/homescan";

import { useT } from "~/i18n/context";
import { CheckIcon } from "./icons";

export function StepNav({
  steps,
  current,
  maxReached,
  onSelect,
}: {
  steps: readonly Step[];
  current: number;
  maxReached: number;
  onSelect: (step: number) => void;
}) {
  const t = useT();
  return (
    <nav aria-label={t.common.steps} className="overflow-x-auto px-4 sm:px-[clamp(16px,4vw,48px)]">
      <ol className="flex gap-1 pb-2">
        {steps.map(({ id }, i) => {
          const state = i === current ? "current" : i < current ? "done" : "todo";
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                disabled={i > maxReached}
                aria-current={i === current ? "step" : undefined}
                className={`flex h-11 items-center gap-2.5 rounded-full pr-4 pl-2 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed ${
                  state === "current"
                    ? "bg-ink text-white"
                    : state === "done"
                      ? "text-ink hover:bg-surface-strong"
                      : "text-muted enabled:hover:bg-surface-strong"
                }`}
              >
                <span
                  className={`grid size-7 place-items-center rounded-full border-[1.5px] text-xs font-semibold ${
                    state === "current"
                      ? "border-accent text-accent"
                      : state === "done"
                        ? "border-brand bg-brand text-brand-contrast"
                        : "border-line-strong"
                  }`}
                >
                  {state === "done" ? <CheckIcon size={14} /> : i + 1}
                </span>
                {t.steps[id]}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
