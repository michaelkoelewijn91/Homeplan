import { useEffect, useState } from "react";
import { useFetcher } from "react-router";

import { addressLookupPath, addressQuerySchema, formatPostcode, type AddressQuery, type AddressResult } from "~/lib/address-lookup";

type Found = Extract<AddressResult, { status: "found" }>;
type Errors = Partial<Record<keyof AddressQuery, string>>;

const empty: AddressQuery = { postcode: "", houseNumber: "", houseNumberAddition: "" };
const inputClass =
  "h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-[invalid=true]:border-danger";

/** Postcode + huisnummer check: finds the address and its CBS wijk (via /api/address) and passes it to the map. */
export function AddressCheck({ onFound }: { onFound: (result: Found | null) => void }) {
  const fetcher = useFetcher<AddressResult>();
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Errors>({});
  // Hidden again once the address is edited, so an old answer never sits next to a new address.
  const [showResult, setShowResult] = useState(false);
  const loading = fetcher.state !== "idle";
  const result = showResult && !loading ? fetcher.data : undefined;

  useEffect(() => {
    if (fetcher.data) onFound(fetcher.data.status === "found" ? fetcher.data : null);
    // Only on a new answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.data]);

  const check = () => {
    const parsed = addressQuerySchema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof AddressQuery] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setShowResult(true);
    void fetcher.load(addressLookupPath(parsed.data));
  };

  const field = (name: keyof AddressQuery) => ({
    id: name,
    name,
    value: values[name],
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
      setShowResult(false);
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        check();
      }}
    >
      <h2 className="font-display text-lg font-semibold text-ink">Zoek je adres</h2>
      <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Field label="Postcode" name="postcode" error={errors.postcode} className="col-span-2 sm:col-span-1">
          <input
            {...field("postcode")}
            className={inputClass}
            placeholder="1234 AB"
            autoComplete="postal-code"
            maxLength={7}
            spellCheck={false}
            onBlur={() => setValues((current) => ({ ...current, postcode: formatPostcode(current.postcode) }))}
          />
        </Field>
        <Field label="Huisnummer" name="houseNumber" error={errors.houseNumber}>
          <input {...field("houseNumber")} className={inputClass} placeholder="12" inputMode="numeric" maxLength={5} />
        </Field>
        <Field label="Toevoeging" name="houseNumberAddition" error={errors.houseNumberAddition}>
          <input {...field("houseNumberAddition")} className={inputClass} placeholder="A" maxLength={6} spellCheck={false} />
        </Field>
        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className="col-span-2 h-12 rounded-full bg-brand px-6 font-semibold text-brand-contrast transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 sm:col-span-1 sm:mt-[26px]"
        >
          {loading ? "Zoeken…" : "Zoek"}
        </button>
      </div>
      <div aria-live="polite">{result && <LookupNote result={result} />}</div>
    </form>
  );
}

function Field({
  label,
  name,
  error,
  className,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-muted">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const list = new Intl.ListFormat("nl-NL", { type: "disjunction" });

function LookupNote({ result }: { result: AddressResult }) {
  const warning = "rounded-lg border border-notice-line bg-notice p-3 text-sm text-notice-ink";
  switch (result.status) {
    case "found":
      return (
        <p className="rounded-lg border border-line bg-white p-3 text-sm text-ink">
          <strong className="font-semibold">{result.address}</strong>
          {result.wijk
            ? ` ligt in de wijk ${result.wijk.name} (${result.wijk.municipality}).`
            : ". De wijk van dit adres kon niet worden geladen; de kaart toont alleen het adres."}
        </p>
      );
    case "not-found":
      return (
        <p className={warning}>
          We vinden dit adres niet.{" "}
          {result.additions.length
            ? `Bedoel je toevoeging ${list.format(result.additions)}?`
            : "Controleer de postcode en het huisnummer."}
        </p>
      );
    default:
      return <p className={warning}>Het adres opzoeken lukt nu niet. Probeer het later opnieuw.</p>;
  }
}
