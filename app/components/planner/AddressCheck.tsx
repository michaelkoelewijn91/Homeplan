import { useEffect, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useFetcher, useRouteLoaderData } from "react-router";

import { buildingFields } from "~/forms/building";
import { homeTypes, type HomePlanInput } from "~/forms/home-plan";
import { addressLookupPath, type AddressQuery, type AddressResult } from "~/lib/address-lookup";
import { maxPanelsFor } from "~/lib/roof";
import { usePlanModel } from "~/tenants/context";
import type { loader as rootLoader } from "~/root";
import { hintClass, Note, questionClass, TextInput } from "./fields";
import { useRememberLookup } from "./lookup-context";
import { SearchIcon, SpinnerIcon } from "./icons";

const formatPostcode = (value: string) =>
  value.toUpperCase().replace(/\s+/g, "").replace(/^(\d{4})([A-Z]{2})$/, "$1 $2");

const addressFields = ["postcode", "houseNumber", "houseNumberAddition"] as const;

const fillOptions = { shouldValidate: true, shouldDirty: true } as const;

/** Postcode + huisnummer check: looks the home up in the Kadaster BAG (via /api/address) and fills in the home details. */
export function AddressCheck() {
  const { register, trigger, getValues, setValue, formState } = useFormContext<HomePlanInput>();
  const lookupAvailable = useRouteLoaderData<typeof rootLoader>("root")?.addressLookup ?? false;
  const { calc } = usePlanModel();
  const fetcher = useFetcher<AddressResult>();
  const remember = useRememberLookup();
  // The address the last lookup was sent for, so the planner can tell when the result no longer applies.
  const sentQuery = useRef<AddressQuery | null>(null);
  // Hidden again once the address is edited, so an old answer never sits next to a new address.
  const [showResult, setShowResult] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const { errors } = formState;
  const loading = fetcher.state !== "idle";
  const result = showResult && !loading ? fetcher.data : undefined;

  useEffect(() => {
    const data = fetcher.data;
    if (!data || !sentQuery.current) return;
    remember(sentQuery.current, data.status === "found" ? data : null);
    if (data.status !== "found") return;
    // A new home: forget answers about the previous one.
    for (const field of buildingFields) {
      if (field === "roofKind") continue;
      setValue(field, field === "existingPanels" ? 0 : null, fillOptions);
    }
    setValue("packageId", null, fillOptions);
    setValue("selectedMeasures", null, fillOptions);
    setValue("measureVariants", null, fillOptions);
    setValue("roofKind", data.roofType === "flat" || data.roofType === "multiple flat" ? "flat" : "pitched", fillOptions);
    if (data.type) setValue("type", data.type, fillOptions);
    if (data.year) setValue("year", data.year, fillOptions);
    if (data.area) setValue("area", data.area, fillOptions);
    if (data.woz) setValue("woz", data.woz, fillOptions);
    // No registered label: estimate it from the build year instead of keeping the form's starting value.
    setValue("label", data.label ?? "unknown", fillOptions);
    if (data.solar) {
      setValue("orient", data.solar.orient, fillOptions);
      const panels = maxPanelsFor(data.solar, calc.solar);
      if (panels >= 4) setValue("panels", Math.min(panels, 40), fillOptions);
    }
    // Only on a new answer; `remember` and the calc don't change while the lookup is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.data]);

  const check = async () => {
    if (!(await trigger([...addressFields], { shouldFocus: true }))) return;
    const [postcode, houseNumber, houseNumberAddition] = getValues([...addressFields]);
    if (!lookupAvailable) {
      setUnavailable(true);
      remember({ postcode, houseNumber, houseNumberAddition }, null);
      return;
    }
    setShowResult(true);
    sentQuery.current = { postcode, houseNumber, houseNumberAddition };
    void fetcher.load(addressLookupPath({ postcode, houseNumber, houseNumberAddition }));
  };

  // Editing the address invalidates an earlier check result.
  const resetOnChange = {
    onChange: () => {
      setShowResult(false);
      setUnavailable(false);
    },
  };

  return (
    <fieldset
      className="flex flex-col gap-4"
      onKeyDown={(event) => {
        // Enter in an address field looks the home up instead of submitting the step.
        if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        void check();
      }}
    >
      <legend className={`${questionClass} mb-3.5`}>Waar woon je?</legend>
      <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_13rem]">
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
          disabled={loading}
          aria-busy={loading}
          className="col-span-2 inline-flex h-14 items-center justify-center gap-2 self-start rounded-full border-[1.5px] border-line-mid px-6 text-[15px] font-semibold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 sm:col-span-1 sm:mt-[26px]"
        >
          {loading ? (
            <>
              <SpinnerIcon size={20} />
              <span className="sr-only">Zoeken…</span>
            </>
          ) : (
            <>
              <SearchIcon size={16} />
              Zoek mijn woning
            </>
          )}
        </button>
      </div>
      <div aria-live="polite">
        {unavailable && (
          <Note>
            Automatisch ophalen van woninggegevens is hier niet beschikbaar. Ga verder en vul de woninggegevens in de
            volgende stap handmatig in.
          </Note>
        )}
        {result && <LookupNote result={result} />}
      </div>
    </fieldset>
  );
}

const listFormat = new Intl.ListFormat("nl", { type: "conjunction" });
const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const peildatum = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });

function LookupNote({ result }: { result: AddressResult }) {
  switch (result.status) {
    case "found": {
      const filled = [
        result.type && `woningtype (${homeTypes[result.type].noun})`,
        result.year && `bouwjaar ${result.year}`,
        result.area && `${result.area} m² woonoppervlak`,
        result.woz &&
          `WOZ-waarde ${euro.format(result.woz)}${result.wozPeildatum ? ` (peildatum ${peildatum.format(new Date(result.wozPeildatum))})` : ""}`,
        result.label && `energielabel ${result.label}`,
        result.solar && result.solar.flatM2 + result.solar.pitchedM2 > 0 && "je dak voor zonnepanelen (zie de stap Zonnepanelen)",
      ].filter((part): part is string => Boolean(part));
      const sources = listFormat.format(
        ["het Kadaster", result.woz && "het WOZ-loket", result.label && "EP-Online", result.roofType && "de 3DBAG"].filter(
          (source): source is string => Boolean(source),
        ),
      );
      return (
        <Note kind={filled.length ? "success" : "warning"}>
          <strong className="font-semibold">{result.address}</strong> gevonden in {sources}.{" "}
          {filled.length
            ? `We hebben ${listFormat.format(filled)} ingevuld. Klopt iets niet? Pas het in de volgende stap aan.`
            : "We konden geen woninggegevens ophalen. Vul ze in de volgende stap handmatig in."}
        </Note>
      );
    }
    case "not-found":
      return (
        <Note kind="warning">
          We vinden dit adres niet in het Kadaster.{" "}
          {result.additions.length
            ? `Op dit huisnummer bestaan toevoegingen zoals ${listFormat.format(result.additions)}. Controleer je toevoeging, of ga verder en vul de woninggegevens in de volgende stap handmatig in.`
            : "We konden je woninggegevens niet ophalen. Controleer je postcode en huisnummer, of ga verder en vul de gegevens in de volgende stap handmatig in."}
        </Note>
      );
    case "not-residential":
      return (
        <Note kind="warning">
          {result.address} is volgens het Kadaster geen woning, dus we konden geen woninggegevens ophalen. Controleer je
          adres of ga verder en vul de gegevens in de volgende stap handmatig in.
        </Note>
      );
    default:
      return (
        <Note kind="warning">
          We konden je woninggegevens niet ophalen. Probeer het later opnieuw, of ga verder en vul de gegevens in de
          volgende stap handmatig in.
        </Note>
      );
  }
}
