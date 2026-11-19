import { Controller, useFormContext, useWatch } from "react-hook-form";

import { batteryOptions, type HomePlan, type HomePlanInput } from "~/forms/home-plan";
import { usePlanModel } from "~/tenants/context";
import { euro, percent } from "~/lib/format";
import { Card, hintClass, Note, OptionCards, questionClass, StepHeading } from "../fields";

export function BatteryStep({ plan }: { plan: HomePlan }) {
  const { batteryCost } = usePlanModel();
  const options = batteryOptions.map((o) => ({
    value: String(o.value),
    label: o.label,
    sub: o.sub,
    price: o.value === 0 ? euro(0) : `≈ ${euro(batteryCost(o.value))}`,
  }));
  const { control } = useFormContext<HomePlanInput>();
  const [battery, solarOn] = useWatch({ control, name: ["battery", "solarOn"] });

  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Thuisbatterij" title="Bewaar je zonnestroom voor de avond.">
        Een thuisbatterij slaat je overschot van overdag op. Zo gebruik je meer eigen stroom, in plaats van die goedkoop
        terug te leveren.
      </StepHeading>

      <Note>
        De salderingsregeling stopt op 1 januari 2027. Daarna levert teruggeleverde stroom veel minder op — precies het
        moment waarop een batterij zich gaat terugverdienen.
      </Note>

      <Controller
        control={control}
        name="battery"
        render={({ field }) => (
          <OptionCards
            legend="Kies een capaciteit"
            value={String(field.value)}
            onChange={(v) => field.onChange(Number(v))}
            options={options}
            minWidth={170}
          />
        )}
      />

      {battery > 0 && solarOn && (
        <Card className="flex flex-col gap-4">
          <span className={questionClass}>Deel van je zonnestroom dat je zelf gebruikt</span>
          <div className="grid grid-cols-[120px_1fr_48px] items-center gap-3.5">
            <SelfUseBar label="Zonder batterij" ratio={plan.selfUseWithout} color="bg-line-strong" />
            <SelfUseBar label="Met batterij" ratio={plan.selfUseWith} color="bg-brand" />
          </div>
        </Card>
      )}
      {battery > 0 && !solarOn && (
        <p className={hintClass}>
          Een batterij loont vooral in combinatie met zonnepanelen. Zonder panelen rekenen we er geen besparing voor.
        </p>
      )}
    </div>
  );
}

function SelfUseBar({ label, ratio, color }: { label: string; ratio: number; color: string }) {
  return (
    <>
      <span className={hintClass}>{label}</span>
      <div className="rounded-full bg-surface">
        <div className={`h-3 rounded-full transition-[width] duration-300 ${color}`} style={{ width: percent(ratio) }} />
      </div>
      <span className="text-right font-semibold tabular-nums">{percent(ratio)}</span>
    </>
  );
}
