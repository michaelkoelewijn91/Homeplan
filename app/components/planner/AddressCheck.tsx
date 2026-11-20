import { useState } from "react";
import { useFormContext } from "react-hook-form";

import type { HomePlanInput } from "~/forms/home-plan";
import { lookupAddress } from "~/lib/address-lookup";
import { hintClass, Note, questionClass, TextInput } from "./fields";
import { SearchIcon, SpinnerIcon } from "./icons";

type Status = "idle" | "loading" | "unavailable" | "error";

const formatPostcode = (value: string) =>
  value.toUpperCase().replace(/\s+/g, "").replace(/^(\d{4})([A-Z]{2})$/, "$1 $2");

const addressFields = ["postcode", "houseNumber", "houseNumberAddition"] as const;

/** Postcode + huisnummer check. The lookup is a stub until the postcode API is connected. */
export function AddressCheck() {
  const { register, trigger, getValues, formState } = useFormContext<HomePlanInput>();
  const [status, setStatus] = useState<Status>("idle");
  const { errors } = formState;

  const check = async () => {
    if (!(await trigger([...addressFields], { shouldFocus: true }))) return;
    setStatus("loading");
    try {
      const [postcode, houseNumber, houseNumberAddition] = getValues([...addressFields]);
      const result = await lookupAddress({ postcode, houseNumber, houseNumberAddition });
      setStatus(result ? "idle" : "unavailable");
    } catch {
      setStatus("error");
    }
  };

  // Editing the address invalidates an earlier check result.
  const resetOnChange = { onChange: () => setStatus("idle") };

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className={`${questionClass} mb-3.5`}>Wat is je adres?</legend>
      <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_11rem]">
        <TextInput
          label="Postcode"
          labelClassName={`${hintClass} mb-1.5 block font-medium`}
          className="col-span-2 sm:col-span-1"
          placeholder="1234 AB"
          autoComplete="postal-code"
          maxLength={7}
          spellCheck={false}
          error={errors.postcode?.message}
          {...register("postcode", {
            ...resetOnChange,
            setValueAs: formatPostcode,
            onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
              event.target.value = formatPostcode(event.target.value);
            },
          })}
        />
        <TextInput
          label="Huisnummer"
          labelClassName={`${hintClass} mb-1.5 block font-medium`}
          placeholder="12"
          inputMode="numeric"
          autoComplete="address-line2"
          maxLength={5}
          error={errors.houseNumber?.message}
          {...register("houseNumber", resetOnChange)}
        />
        <TextInput
          label="Toevoeging"
          labelClassName={`${hintClass} mb-1.5 block font-medium`}
          placeholder="A"
          maxLength={6}
          spellCheck={false}
          error={errors.houseNumberAddition?.message}
          {...register("houseNumberAddition", resetOnChange)}
        />
        <button
          type="button"
          onClick={() => void check()}
          disabled={status === "loading"}
          aria-busy={status === "loading"}
          className="col-span-2 inline-flex h-14 items-center justify-center gap-2 self-start rounded-full border-[1.5px] border-line-mid px-6 text-[15px] font-semibold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 sm:col-span-1 sm:mt-[26px]"
        >
          {status === "loading" ? (
            <>
              <SpinnerIcon size={20} />
              <span className="sr-only">Zoeken…</span>
            </>
          ) : (
            <>
              <SearchIcon size={16} />
              Zoek woning
            </>
          )}
        </button>
      </div>
      <div aria-live="polite">
        {status === "unavailable" && (
          <Note>
            Automatisch ophalen van woninggegevens is nog niet beschikbaar. Vul de gegevens hieronder zelf in.
          </Note>
        )}
        {status === "error" && (
          <Note kind="warning">We konden je adres niet opzoeken. Probeer het later opnieuw of vul de gegevens zelf in.</Note>
        )}
      </div>
    </fieldset>
  );
}
