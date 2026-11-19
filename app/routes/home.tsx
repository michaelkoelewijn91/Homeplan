import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { HouseViewer } from "~/components/house/HouseViewer";
import { ChevronLeftIcon, ChevronRightIcon, LogoIcon } from "~/components/planner/icons";
import { LiveEstimate } from "~/components/planner/LiveEstimate";
import { StepNav } from "~/components/planner/StepNav";
import { BatteryStep } from "~/components/planner/steps/BatteryStep";
import { EvStep } from "~/components/planner/steps/EvStep";
import { HeatPumpStep } from "~/components/planner/steps/HeatPumpStep";
import { HomeStep } from "~/components/planner/steps/HomeStep";
import { OverviewStep } from "~/components/planner/steps/OverviewStep";
import { SolarStep } from "~/components/planner/steps/SolarStep";
import { UsageStep } from "~/components/planner/steps/UsageStep";
import {
  calculatePlan,
  coercePlanInput,
  homePlanDefaults,
  homePlanSchema,
  stepFields,
  steps,
  type HomePlanInput,
} from "~/forms/home-plan";
import type { Route } from "./+types/home";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Homeplan — je woning verduurzamen" },
    {
      name: "description",
      content: "Bereken in een paar stappen wat zonnepanelen, een thuisbatterij, thuis laden en een warmtepomp je opleveren.",
    },
  ];
}

const stepComponents = [HomeStep, UsageStep, SolarStep, BatteryStep, HeatPumpStep, EvStep, OverviewStep];
const lastStep = steps.length - 1;

export default function Home() {
  const form = useForm<HomePlanInput>({
    resolver: zodResolver(homePlanSchema),
    defaultValues: homePlanDefaults,
    mode: "onChange",
  });
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);

  // Recompute on every change; invalid fields fall back to their defaults while typing.
  const values = useWatch({ control: form.control });
  const input = coercePlanInput(values);
  const plan = calculatePlan(input);

  const goTo = (next: number) => {
    setStep(next);
    setMaxReached((max) => Math.max(max, next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const next = async () => {
    if (step === lastStep) {
      form.reset(homePlanDefaults);
      setMaxReached(0);
      goTo(0);
      return;
    }
    if (await form.trigger(stepFields[step], { shouldFocus: true })) goTo(step + 1);
  };

  const StepComponent = stepComponents[step];

  return (
    <div className="flex min-h-screen flex-col bg-sand text-ink">
      <header className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-[clamp(16px,4vw,48px)]">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-[10px] bg-ink text-lime">
            <LogoIcon size={20} />
          </div>
          <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">Homeplan</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-[#525C56]">
            Stap {step + 1} van {steps.length}
          </span>
          <div
            role="progressbar"
            aria-label="Voortgang"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
            className="h-1.5 w-40 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full rounded-full bg-forest transition-[width] duration-300"
              style={{ width: `${((step + 1) / steps.length) * 100}%` }}
            />
          </div>
        </div>
      </header>

      <StepNav current={step} maxReached={maxReached} onSelect={goTo} />

      <main className="mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] lg:grid-rows-[auto_1fr] px-4 pt-6 pb-12 sm:px-[clamp(16px,4vw,48px)]">
        <div className="lg:col-start-2 lg:row-start-1">
          <HouseViewer step={step} input={input} />
        </div>

        <FormProvider {...form}>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void next();
            }}
            className="flex min-w-0 flex-col gap-10 lg:col-start-1 lg:row-span-2 lg:row-start-1 rounded-[28px] border border-[#E6E4DD] bg-white p-6 sm:p-[clamp(24px,4vw,56px)]"
          >
            <StepComponent plan={plan} />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#ECEAE4] pt-8">
              <div>
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => goTo(step - 1)}
                    className="inline-flex h-14 items-center gap-2.5 rounded-full border-[1.5px] border-[#D4D2CA] px-7 text-[15px] font-semibold transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                  >
                    <ChevronLeftIcon />
                    Terug
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="inline-flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 text-[15px] font-semibold text-white transition hover:bg-[#26342C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
              >
                {step < lastStep ? `Verder naar ${steps[step + 1].toLowerCase()}` : "Opnieuw beginnen"}
                <ChevronRightIcon />
              </button>
            </div>
          </form>
        </FormProvider>

        <LiveEstimate plan={plan} />
      </main>
    </div>
  );
}
