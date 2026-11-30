import { useFormat, useLocalized, useT } from "~/i18n/context";
import { usePlanModel, useTenant } from "~/tenants/context";
import { Card, hintClass, questionClass, Stat, StepHeading } from "../fields";
import { ClockIcon, CoinsIcon, EuroIcon } from "../icons";
import type { StepProps } from "./types";

export function ActionsStep({ plan }: StepProps) {
  const { copy } = useTenant();
  const t = useT();
  const a = t.actions;
  const l = useLocalized();
  const { euro, years } = useFormat();
  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={a.eyebrow} title={a.title}>
        {a.intro(l(plan.selection.active.name), euro(plan.yearlySavings), euro(plan.netInvestment))}
      </StepHeading>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3">
        <Stat icon={CoinsIcon} label={a.savings} value={euro(plan.yearlySavings)} />
        <Stat icon={EuroIcon} label={a.investment} value={euro(plan.netInvestment)} />
        <Stat icon={ClockIcon} label={a.payback} value={years(plan.paybackYears)} />
      </div>

      {copy.help && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-brand p-6 text-brand-contrast">
          <div className="flex max-w-[52ch] flex-col gap-1">
            <h2 className="font-display text-lg font-semibold">{l(copy.help.title)}</h2>
            <p className="text-sm opacity-90">{l(copy.help.text)}</p>
          </div>
          <a
            href={copy.help.link.url}
            className="inline-flex h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-brand transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-contrast print:hidden"
          >
            {l(copy.help.link.label)}
          </a>
        </div>
      )}

      <LocalSchemes plan={plan} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
        <Card className="flex flex-col items-start gap-3 print:hidden">
          <h2 className={questionClass}>{a.save}</h2>
          <p className={hintClass}>{a.saveText}</p>
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-auto inline-flex h-11 items-center rounded-full border-[1.5px] border-line-mid px-5 text-sm font-semibold transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {a.print}
          </button>
        </Card>
        <Card className="flex flex-col items-start gap-3">
          <h2 className={questionClass}>{a.finance}</h2>
          <p className={hintClass}>{a.financeText}</p>
          <a href="https://www.warmtefonds.nl/" className="mt-auto text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
            {a.financeLink}
          </a>
        </Card>
      </div>

      <Card>
        <h2 className={questionClass}>{a.tipsTitle}</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-normal text-ink">
          {a.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Card>

      <p className={hintClass}>
        {a.disclaimer}
        {copy.disclaimer && <> {l(copy.disclaimer)}</>}
      </p>
    </div>
  );
}

/** Municipal subsidies and loans. */
function LocalSchemes({ plan }: { plan: StepProps["plan"] }) {
  const { schemes } = usePlanModel();
  const t = useT();
  const l = useLocalized();
  const { euro } = useFormat();
  if (!schemes.length) return null;
  const applied = new Map(plan.localSubsidies.map((s) => [s.id, s.amount]));
  return (
    <Card>
      <h2 className={questionClass}>{t.actions.schemes}</h2>
      <ul className="mt-2">
        {schemes.map((s) => (
          <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line-soft py-3 text-sm first:border-t-0">
            <div className="flex min-w-0 flex-col gap-0.5">
              {s.url ? (
                <a href={s.url} className="font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
                  {l(s.name)}
                </a>
              ) : (
                <strong className="font-semibold">{l(s.name)}</strong>
              )}
              <span className={hintClass}>{l(s.description)}</span>
            </div>
            <span className="font-semibold tabular-nums">
              {s.kind === "loan" ? t.actions.loan : applied.has(s.id) ? `− ${euro(applied.get(s.id)!)}` : t.actions.notInPackage}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
