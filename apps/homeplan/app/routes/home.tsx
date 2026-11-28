import { zodResolver } from "@hookform/resolvers/zod";
import { allSteps, homePlanSchema, type HomePlanInput, type StepId } from "@sustainability/model";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { HouseViewer } from "~/components/house/HouseViewer";
import { BrandLogo } from "~/components/planner/BrandLogo";
import { ChevronLeftIcon, ChevronRightIcon } from "~/components/planner/icons";
import { LiveEstimate } from "~/components/planner/LiveEstimate";
import { LocaleSwitch } from "~/components/planner/LocaleSwitch";
import { LookupProvider, useAddressChecked, useFoundHome } from "~/components/planner/lookup-context";
import { StepNav } from "~/components/planner/StepNav";
import { ActionsStep } from "~/components/planner/steps/ActionsStep";
import { AddressStep } from "~/components/planner/steps/AddressStep";
import { ConfirmStep } from "~/components/planner/steps/ConfirmStep";
import { HouseholdStep } from "~/components/planner/steps/HouseholdStep";
import { PackageStep } from "~/components/planner/steps/PackageStep";
import { ScoreStep } from "~/components/planner/steps/ScoreStep";
import type { HousePart, StepProps } from "~/components/planner/steps/types";
import { defaultLocale, localePath, type Locale } from "~/i18n/config";
import { useLocalized, useT } from "~/i18n/context";
import { pickLocalized } from "~/i18n/localized";
import { usePlanModel, useTenant } from "~/tenants/context";
import { defaultTenant } from "~/tenants/default";
import type { Tenant } from "~/tenants/schema";
import type { Route } from "./+types/home";

export function meta({ matches, location }: Route.MetaArgs) {
  const root = matches.find((m) => m?.id === "root")?.loaderData as
    | { tenant?: Tenant; locale?: Locale; localeSwitch?: boolean }
    | undefined;
  const tenant = root?.tenant ?? defaultTenant;
  const locale = root?.locale ?? defaultLocale;
  const title = pickLocalized(tenant.meta.title, locale);
  const description = pickLocalized(tenant.meta.description, locale);
  // hreflang alternates; the search keeps ?tenant= in dev.
  const alternates = root?.localeSwitch
    ? tenant.locales.map((l) => ({ tagName: "link", rel: "alternate", hrefLang: l, href: localePath(l) + location.search }))
    : [];
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:locale", content: locale === "nl" ? "nl_NL" : "en_GB" },
    ...(tenant.meta.ogImage ? [{ property: "og:image", content: tenant.meta.ogImage }] : []),
    ...alternates,
  ];
}

const stepComponents: Record<StepId, (props: StepProps) => React.ReactNode> = {
  address: AddressStep,
  confirm: ConfirmStep,
  household: HouseholdStep,
  score: ScoreStep,
  package: PackageStep,
  actions: ActionsStep,
};

export default function Home() {
  const tenant = useTenant();
  const t = useT();
  const model = usePlanModel();
  const { steps } = model;
  const lastStep = steps.length - 1;

  const form = useForm<HomePlanInput>({
    resolver: zodResolver(homePlanSchema),
    defaultValues: model.defaults,
    mode: "onChange",
  });
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [focusPart, setFocusPart] = useState<HousePart | null>(null);

  // Recompute on every change; invalid fields fall back to their defaults while typing.
  const values = useWatch({ control: form.control });
  const input = model.coerceInput(values);
  const plan = model.calculatePlan(input);
  const current = steps[step];
  // Valid when none of the current step's fields has a schema issue (validated live, not only after touching).
  const stepFields: readonly string[] = current.fields;
  const parsed = homePlanSchema.safeParse(values);
  const stepValid = parsed.success || !parsed.error.issues.some((issue) => stepFields.includes(String(issue.path[0])));

  const goTo = (next: number) => {
    setFocusPart(null);
    setStep(next);
    setMaxReached((max) => Math.max(max, next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const next = async () => {
    if (step === lastStep) {
      form.reset(model.defaults);
      setMaxReached(0);
      goTo(0);
      return;
    }
    if (await form.trigger([...current.fields], { shouldFocus: true })) goTo(step + 1);
  };

  const StepComponent = stepComponents[current.id];
  // Before the package step the house shows today's situation; from there on it follows the ticked measures.
  const showsPlan = current.id === "package" || current.id === "actions";
  const houseInput: HomePlanInput = showsPlan
    ? { ...plan.effectiveInput, solarOn: plan.effectiveInput.solarOn || input.existingPanels > 0, panels: plan.effectiveInput.solarOn ? plan.effectiveInput.panels + input.existingPanels : input.existingPanels }
    : { ...input, solarOn: input.existingPanels > 0, panels: input.existingPanels, battery: 0, ev: false, hp: "none" };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="flex flex-wrap print:hidden items-center justify-between gap-4 px-4 py-5 sm:px-[clamp(16px,4vw,48px)]">
        <BrandLogo brand={tenant.brand} />
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-sm text-muted-strong">{t.common.stepOf(step + 1, steps.length)}</span>
          <div
            role="progressbar"
            aria-label={t.common.progress}
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
            className="h-1.5 w-40 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300"
              style={{ width: `${((step + 1) / steps.length) * 100}%` }}
            />
          </div>
          <LocaleSwitch />
        </div>
      </header>

      <div className="print:hidden">
        <StepNav steps={steps} current={step} maxReached={maxReached} onSelect={goTo} />
      </div>

      <main className="grid w-full flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)] lg:grid-rows-[auto_1fr] px-4 pt-6 pb-12 sm:px-[clamp(16px,4vw,48px)]">
        <FormProvider {...form}>
          <LookupProvider>
            <div className="lg:col-start-2 lg:row-start-1 print:hidden">
              <PlannerHouse
                step={allSteps.findIndex((s) => s.id === current.id)}
                position={step + 1}
                label={t.steps[current.id]}
                input={houseInput}
                focus={focusPart}
              />
            </div>

            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void next();
              }}
              className="flex min-w-0 flex-col gap-10 lg:col-start-1 lg:row-span-2 lg:row-start-1 rounded-[28px] border border-line-soft bg-white p-6 sm:p-[clamp(24px,4vw,56px)]"
            >
              <StepComponent plan={plan} onNext={() => void next()} onFocusPart={setFocusPart} />

              <div className="print:hidden sticky bottom-0 z-10 -mx-6 -mb-6 flex items-center justify-between gap-4 rounded-b-[28px] border-t border-line-soft bg-white px-6 py-6 sm:-mx-[clamp(24px,4vw,56px)] sm:-mb-[clamp(24px,4vw,56px)] sm:px-[clamp(24px,4vw,56px)] sm:py-[clamp(20px,2.5vw,32px)]">
                <div>
                  {step > 0 && (
                    <button
                      type="button"
                      onClick={() => goTo(step - 1)}
                      className="inline-flex h-14 items-center gap-2.5 rounded-full border-[1.5px] border-line-mid px-7 text-[15px] font-semibold transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <ChevronLeftIcon />
                      {t.common.back}
                    </button>
                  )}
                </div>
                <NextButton
                  disabled={step < lastStep && !stepValid}
                  needsLookup={current.id === "address"}
                  nextLabel={step < lastStep ? t.steps[steps[step + 1].id] : null}
                />
              </div>
            </form>

            <LiveEstimate plan={plan} stepId={current.id} />
          </LookupProvider>
        </FormProvider>
      </main>

      <SiteFooter />
    </div>
  );
}

/** The 3D house, with the bouwlagen of the found home so it gets the real number of storeys. */
function PlannerHouse(props: Omit<React.ComponentProps<typeof HouseViewer>, "floors">) {
  const found = useFoundHome();
  return <HouseViewer {...props} floors={found?.floors} />;
}

/** "Verder" button; on the address step it waits until "Zoek mijn woning" finished for the current address. */
function NextButton({ disabled, needsLookup, nextLabel }: { disabled: boolean; needsLookup: boolean; nextLabel: string | null }) {
  const addressChecked = useAddressChecked();
  const t = useT();
  return (
    <button
      type="submit"
      disabled={disabled || (needsLookup && !addressChecked)}
      className="inline-flex h-14 items-center gap-2.5 rounded-full bg-ink px-7 text-[15px] font-semibold text-white transition hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {nextLabel ? (
        <>
          <span className="sm:hidden">{t.common.next}</span>
          <span className="hidden sm:inline">{t.common.nextTo(nextLabel)}</span>
        </>
      ) : (
        t.common.restart
      )}
      <ChevronRightIcon />
    </button>
  );
}

function SiteFooter() {
  const { brand, copy } = useTenant();
  const t = useT();
  const l = useLocalized();
  const { text, links } = copy.footer;
  if (!text && !links.length && !brand.poweredBy) return null;
  return (
    <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-4 py-6 text-sm text-muted sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {text && <span>{l(text)}</span>}
        {links.map((link) => (
          <a key={link.url} href={link.url} className="underline underline-offset-[3px] hover:text-ink">
            {l(link.label)}
          </a>
        ))}
      </div>
      {brand.poweredBy && <span className="text-xs">{t.common.poweredBy}</span>}
    </footer>
  );
}
