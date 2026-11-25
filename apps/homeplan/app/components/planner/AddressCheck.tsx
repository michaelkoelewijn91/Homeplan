import { useEffect, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useFetcher, useRouteLoaderData } from "react-router";

import { buildingFields } from "~/forms/building";
import type { HomePlanInput } from "~/forms/home-plan";
import { useFormat, useT } from "~/i18n/context";
import { addressLookupPath, type AddressQuery, type AddressResult } from "~/lib/address-lookup";
import { maxPanelsFor } from "~/lib/roof";
import { usePlanModel, useTenant } from "~/tenants/context";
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
  const t = useT();
  const a = t.address;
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
    setValue("ep2", data.ep2 ?? null, fillOptions);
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
      <legend className={`${questionClass} mb-3.5`}>{a.question}</legend>
      <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_13rem]">
        <TextInput
          label={a.postcode}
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
          label={a.houseNumber}
          labelClassName={`${hintClass} mb-1.5 block font-medium`}
          placeholder="12"
          inputMode="numeric"
          autoComplete="address-line2"
          maxLength={5}
          error={errors.houseNumber?.message}
          {...register("houseNumber", resetOnChange)}
        />
        <TextInput
          label={a.addition}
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
              <span className="sr-only">{a.searching}</span>
            </>
          ) : (
            <>
              <SearchIcon size={16} />
              {a.search}
            </>
          )}
        </button>
      </div>
      <div aria-live="polite">
        {unavailable && (
          <Note>{a.unavailable}</Note>
        )}
        {result && <LookupNote result={result} />}
      </div>
      <Consent />
    </fieldset>
  );
}

/** "Door gebruik te maken… gebruiksvoorwaarden… privacyverklaring…"; the words link to the tenant's documents when set. */
function Consent() {
  const { consent } = useTenant().copy;
  const c = useT().address.consent;
  const linkTo = (url: string | null, label: string) =>
    url ? (
      <a href={url} target="_blank" rel="noreferrer" className="font-medium text-brand underline underline-offset-[3px] hover:text-ink">
        {label}
      </a>
    ) : (
      label
    );
  return (
    <p className={hintClass}>
      {c.before}
      {linkTo(consent.terms, c.terms)}
      {c.middle}
      {linkTo(consent.privacy, c.privacy)}
      {c.after}
    </p>
  );
}

function LookupNote({ result }: { result: AddressResult }) {
  const t = useT();
  const f = useFormat();
  const a = t.address;
  switch (result.status) {
    case "found": {
      const filled = [
        result.type && a.filled.type(t.homeTypes[result.type].noun),
        result.year && a.filled.year(result.year),
        result.area && a.filled.area(result.area),
        result.woz && a.filled.woz(f.euro(result.woz), result.wozPeildatum ? f.dateNumeric(result.wozPeildatum) : null),
        result.label && a.filled.label(result.label),
        result.solar && result.solar.flatM2 + result.solar.pitchedM2 > 0 && a.filled.roof,
      ].filter((part): part is string => Boolean(part));
      const sources = f.list(
        [a.sources.kadaster, result.woz && a.sources.woz, result.label && a.sources.epOnline, result.roofType && a.sources.bag3d].filter(
          (source): source is string => Boolean(source),
        ),
      );
      return (
        <Note kind={filled.length ? "success" : "warning"}>
          <strong className="font-semibold">{result.address}</strong>
          {a.foundIn(sources)}
          {filled.length ? a.filledIn(f.list(filled)) : a.nothingFilled}
        </Note>
      );
    }
    case "not-found":
      return (
        <Note kind="warning">
          {a.notFound} {result.additions.length ? a.notFoundAdditions(f.list(result.additions)) : a.notFoundNoAdditions}
        </Note>
      );
    case "not-residential":
      return <Note kind="warning">{a.notResidential(result.address)}</Note>;
    default:
      return <Note kind="warning">{a.error}</Note>;
  }
}
