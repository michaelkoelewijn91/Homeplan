import { useEffect, useState } from "react";
import { useFetcher } from "react-router";

import { addressLookupPath, addressQuerySchema, formatPostcode, type AddressQuery, type AddressResult } from "~/lib/address-lookup";

type Found = Extract<AddressResult, { status: "found" }>;
type Errors = Partial<Record<keyof AddressQuery, string>>;

const empty: AddressQuery = { postcode: "", houseNumber: "", houseNumberAddition: "" };
const inputClass =
  "h-11 w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-white px-3 text-[15px] font-medium text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-[invalid=true]:border-danger";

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
      aria-label="Zoek een adres"
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        check();
      }}
    >
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)] items-start gap-2">
        <Field label="Postcode" name="postcode" error={errors.postcode}>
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
      </div>
      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className="h-11 rounded-full bg-ink px-6 text-[15px] font-semibold text-white transition hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
      >
        {loading ? "Zoeken…" : "Zoek adres"}
      </button>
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
      <label htmlFor={name} className="mb-1.5 block text-[13px] font-semibold text-muted-strong">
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
  const warning = "rounded-[14px] border border-notice-line bg-notice p-3 text-sm text-notice-ink";
  switch (result.status) {
    case "found":
      return (
        <p className="rounded-[14px] bg-surface p-3 text-sm text-ink">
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
