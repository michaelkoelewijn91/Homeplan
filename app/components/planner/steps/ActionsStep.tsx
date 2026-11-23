import { euro, years } from "~/lib/format";
import { usePlanModel, useTenant } from "~/tenants/context";
import { Card, hintClass, questionClass, Stat, StepHeading } from "../fields";
import type { StepProps } from "./types";

const tips = [
  "Zet de verwarming een graad lager; dat scheelt al snel enkele procenten gas.",
  "Dicht kieren bij deuren en ramen met tochtstrips.",
  "Plaats radiatorfolie achter radiatoren aan een buitenmuur.",
  "Douche een paar minuten korter met een waterbesparende douchekop.",
  "Laat je cv-installatie waterzijdig inregelen.",
];

export function ActionsStep({ plan }: StepProps) {
  const { copy } = useTenant();
  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Vervolgstappen" title="Wat wil je nu doen?">
        Met het pakket “{plan.selection.active.name}” bespaar je ongeveer {euro(plan.yearlySavings)} per jaar, bij een
        netto investering van {euro(plan.netInvestment)}.
      </StepHeading>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3">
        <Stat label="Besparing per jaar" value={euro(plan.yearlySavings)} />
        <Stat label="Investering" value={euro(plan.netInvestment)} />
        <Stat label="Terugverdientijd" value={years(plan.paybackYears)} />
      </div>

      {copy.help && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-brand p-6 text-brand-contrast">
          <div className="flex max-w-[52ch] flex-col gap-1">
            <h2 className="font-display text-lg font-semibold">{copy.help.title}</h2>
            <p className="text-sm opacity-90">{copy.help.text}</p>
          </div>
          <a
            href={copy.help.link.url}
            className="inline-flex h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-brand transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-contrast print:hidden"
          >
            {copy.help.link.label}
          </a>
        </div>
      )}

      <LocalSchemes plan={plan} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
        <Card className="flex flex-col items-start gap-3 print:hidden">
          <h2 className={questionClass}>Bewaar je resultaat</h2>
          <p className={hintClass}>Druk je plan af of sla het op als PDF om het rustig terug te lezen.</p>
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-auto inline-flex h-11 items-center rounded-full border-[1.5px] border-line-mid px-5 text-sm font-semibold transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Afdrukken of PDF
          </button>
        </Card>
        <Card className="flex flex-col items-start gap-3">
          <h2 className={questionClass}>Financieren</h2>
          <p className={hintClass}>Via het Nationaal Warmtefonds kun je een lening aanvragen voor het verduurzamen van je woning.</p>
          <a href="https://www.warmtefonds.nl/" className="mt-auto text-sm font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
            Naar het Warmtefonds
          </a>
        </Card>
      </div>

      <Card>
        <h2 className={questionClass}>Vandaag al besparen</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-normal text-ink">
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Card>

      <p className={hintClass}>
        Indicatieve schatting, geen offerte. Controleer subsidievoorwaarden altijd bij de aanbieder.
        {copy.disclaimer && <> {copy.disclaimer}</>}
      </p>
    </div>
  );
}

/** Municipal subsidies and loans. */
function LocalSchemes({ plan }: { plan: StepProps["plan"] }) {
  const { schemes } = usePlanModel();
  if (!schemes.length) return null;
  const applied = new Map(plan.localSubsidies.map((s) => [s.id, s.amount]));
  return (
    <Card>
      <h2 className={questionClass}>Regelingen in jouw gemeente</h2>
      <ul className="mt-2">
        {schemes.map((s) => (
          <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line-soft py-3 text-sm first:border-t-0">
            <div className="flex min-w-0 flex-col gap-0.5">
              {s.url ? (
                <a href={s.url} className="font-semibold text-brand underline underline-offset-[3px] hover:text-ink">
                  {s.name}
                </a>
              ) : (
                <strong className="font-semibold">{s.name}</strong>
              )}
              <span className={hintClass}>{s.description}</span>
            </div>
            <span className="font-semibold tabular-nums">
              {s.kind === "loan" ? "Lening" : applied.has(s.id) ? `− ${euro(applied.get(s.id)!)}` : "Niet in dit pakket"}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
