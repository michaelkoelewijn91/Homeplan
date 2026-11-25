import { useLocalized, useT } from "~/i18n/context";
import { useTenant } from "~/tenants/context";
import { AddressCheck } from "../AddressCheck";
import { StepHeading } from "../fields";

export function AddressStep() {
  const { copy } = useTenant();
  const t = useT();
  const l = useLocalized();
  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow={t.address.eyebrow} title={t.address.title}>
        {copy.homeIntro ? l(copy.homeIntro) : t.address.intro}
      </StepHeading>
      <AddressCheck />
    </div>
  );
}
