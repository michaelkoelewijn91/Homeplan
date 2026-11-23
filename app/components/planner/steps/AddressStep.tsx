import { useTenant } from "~/tenants/context";
import { AddressCheck } from "../AddressCheck";
import { StepHeading } from "../fields";
import type { StepProps } from "./types";

export function AddressStep({ onNext }: StepProps) {
  const { copy } = useTenant();
  return (
    <div className="flex flex-col gap-10">
      <StepHeading eyebrow="Gratis woningscan" title="Ontdek wat jouw woning nodig heeft.">
        {copy.homeIntro ??
          "Vul je adres in. Wij zoeken je woning op en laten in een paar minuten zien wat je kunt verbeteren, wat het kost en wat het oplevert."}
      </StepHeading>
      <AddressCheck onFound={onNext} />
    </div>
  );
}
