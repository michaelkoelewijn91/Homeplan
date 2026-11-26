import { Fragment, useEffect, useId, useState } from "react";
import { useFetcher } from "react-router";

import {
  addressLookupPath,
  addressSearchSchema,
  addressSuggestPath,
  type AddressResult,
  type AddressSuggestion,
  type SuggestResult,
} from "~/lib/address-lookup";
import { useTenant } from "~/tenants/context";

type Found = Extract<AddressResult, { status: "found" }>;

const suggestDelayMs = 200;
const minSuggestLength = 2;

/**
 * One "Zoek op adres of postcode" field (a combobox): suggests addresses and postcodes (via /api/address/suggest)
 * while typing, then finds the chosen one and its CBS wijk (via /api/address) and passes it to the map.
 * Submitting without choosing looks up the best match for the typed text.
 */
export function AddressCheck({ onFound }: { onFound: (result: Found | null) => void }) {
  const { slug } = useTenant();
  const fetcher = useFetcher<AddressResult>();
  const suggest = useFetcher<SuggestResult>();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Hidden again once the text is edited, so an old answer never sits next to a new search.
  const [showResult, setShowResult] = useState(false);
  const loading = fetcher.state !== "idle";
  const result = showResult && !loading ? fetcher.data : undefined;
  // Postcodes first, like the groups the list shows, so the keyboard order matches.
  const suggestions = suggest.data?.status === "ok" ? groupByKind(suggest.data.suggestions) : [];
  const expanded = open && suggestions.length > 0;

  useEffect(() => {
    if (fetcher.data) onFound(fetcher.data.status === "found" ? fetcher.data : null);
    // Only on a new answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.data]);

  useEffect(() => {
    const text = query.trim();
    if (!open || text.length < minSuggestLength) return;
    const timer = setTimeout(() => void suggest.load(addressSuggestPath(text, slug)), suggestDelayMs);
    return () => clearTimeout(timer);
    // `suggest` changes identity on every load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open]);

  const lookup = (by: { id: string } | { q: string }) => {
    setOpen(false);
    setActive(-1);
    setShowResult(true);
    void fetcher.load(addressLookupPath(by, slug));
  };

  const choose = (suggestion: AddressSuggestion) => {
    setQuery(suggestion.label);
    setError(undefined);
    lookup({ id: suggestion.id });
  };

  const submit = () => {
    if (expanded && active >= 0) return choose(suggestions[active]);
    const parsed = addressSearchSchema.safeParse(query);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setError(undefined);
    lookup({ q: parsed.data });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!expanded) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      // Cycles through -1 (the typed text) and every suggestion.
      const slots = suggestions.length + 1;
      setActive((current) => ((current + 1 + step + slots) % slots) - 1);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <form
      noValidate
      role="search"
      aria-label="Zoek een adres"
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="relative">
        <label htmlFor="address-search" className="mb-1.5 block text-[13px] font-semibold text-muted-strong">
          Zoek op adres of postcode
        </label>
        <input
          id="address-search"
          name="q"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "address-search-error" : undefined}
          value={query}
          placeholder="Bijv. Dorpsstraat 1 of 1234 AB"
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          className="h-11 w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-white px-3 text-[15px] font-medium text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-[invalid=true]:border-danger"
          onChange={(event) => {
            setQuery(event.target.value);
            setError(undefined);
            setShowResult(false);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        />
        {expanded && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Suggesties"
            className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-[14px] border border-line bg-white py-1 shadow-lg"
          >
            {suggestions.map((suggestion, index) => {
              const postcode = suggestion.kind === "postcode" ? splitPostcode(suggestion.label) : null;
              return (
                <Fragment key={suggestion.id}>
                  {suggestion.kind !== suggestions[index - 1]?.kind && (
                    <li role="presentation" className="px-3 pt-2 pb-1 text-[12px] font-semibold text-muted">
                      {suggestion.kind === "postcode" ? "Postcode" : "Adres"}
                    </li>
                  )}
                  <li
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === active}
                    className="flex cursor-pointer items-baseline gap-2 px-3 py-2 text-[14px] text-ink aria-selected:bg-surface"
                    // mousedown, not click: it runs before the input's blur closes the list.
                    onMouseDown={(event) => {
                      event.preventDefault();
                      choose(suggestion);
                    }}
                    onMouseEnter={() => setActive(index)}
                  >
                    {postcode ? (
                      <>
                        <span className="shrink-0 font-semibold">{postcode.code}</span>
                        {postcode.rest && <span className="min-w-0 truncate text-[13px] text-muted">{postcode.rest}</span>}
                      </>
                    ) : (
                      <span className="min-w-0 truncate">{suggestion.label}</span>
                    )}
                  </li>
                </Fragment>
              );
            })}
          </ul>
        )}
        {error && (
          <p id="address-search-error" className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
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

/** Postcodes before addresses, each in the order the Locatieserver ranked them. */
const groupByKind = (suggestions: AddressSuggestion[]) => [
  ...suggestions.filter((suggestion) => suggestion.kind === "postcode"),
  ...suggestions.filter((suggestion) => suggestion.kind !== "postcode"),
];

/** "Spireaweide, 2742GC Waddinxveen" → { code: "2742 GC", rest: "Spireaweide, Waddinxveen" }; null without a postcode. */
function splitPostcode(label: string) {
  const match = /\b(\d{4}) ?([A-Z]{2})\b/.exec(label);
  if (!match) return null;
  const rest = (label.slice(0, match.index) + label.slice(match.index + match[0].length))
    .replace(/\s+/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "");
  return { code: `${match[1]} ${match[2]}`, rest };
}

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
      return <p className={warning}>We vinden dit adres niet in deze gemeente. Controleer de spelling of zoek op postcode.</p>;
    default:
      return <p className={warning}>Het adres opzoeken lukt nu niet. Probeer het later opnieuw.</p>;
  }
}
