import { steps } from "~/forms/home-plan";
import { CheckIcon } from "./icons";

export function StepNav({
  current,
  maxReached,
  onSelect,
}: {
  current: number;
  maxReached: number;
  onSelect: (step: number) => void;
}) {
  return (
    <nav aria-label="Stappen" className="overflow-x-auto px-4 sm:px-[clamp(16px,4vw,48px)]">
      <ol className="flex gap-1 pb-2">
        {steps.map((label, i) => {
          const state = i === current ? "current" : i < current ? "done" : "todo";
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                disabled={i > maxReached}
                aria-current={i === current ? "step" : undefined}
                className={`flex h-11 items-center gap-2.5 rounded-full pr-4 pl-2 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-forest disabled:cursor-not-allowed ${
                  state === "current"
                    ? "bg-ink text-white"
                    : state === "done"
                      ? "text-ink hover:bg-[#EAE8E2]"
                      : "text-muted enabled:hover:bg-[#EAE8E2]"
                }`}
              >
                <span
                  className={`grid size-7 place-items-center rounded-full border-[1.5px] text-xs font-semibold ${
                    state === "current"
                      ? "border-lime text-lime"
                      : state === "done"
                        ? "border-forest bg-forest text-white"
                        : "border-[#C4C8BF]"
                  }`}
                >
                  {state === "done" ? <CheckIcon size={14} /> : i + 1}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
