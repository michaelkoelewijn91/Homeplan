import { useEffect, useRef, useState } from "react";

import { intlLocale, type Locale } from "~/i18n/config";
import { useLocale } from "~/i18n/context";

/** Count-up length; long enough to read as motion, short enough to never hold back a value. */
const defaultDuration = 700;
/** easeOutExpo: fast start, long soft landing. Matches `--ease-smooth` in app.css. */
const easeOut = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Num = { value: number; decimals: number; grouped: boolean; sign: string };
type Parsed = { skeleton: string; parts: string[]; numbers: Num[] };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const numberSyntax = new Map<Locale, { pattern: RegExp; group: string; decimal: string }>();
/** Group and decimal separators of a locale ("." and "," in Dutch), and a pattern that finds its numbers. */
function syntaxFor(locale: Locale) {
  let syntax = numberSyntax.get(locale);
  if (!syntax) {
    const parts = new Intl.NumberFormat(intlLocale[locale]).formatToParts(12345.6);
    const group = parts.find((p) => p.type === "group")?.value ?? ",";
    const decimal = parts.find((p) => p.type === "decimal")?.value ?? ".";
    const [g, d] = [escape(group), escape(decimal)];
    syntax = { pattern: new RegExp(`([-−]?)(\\d{1,3}(?:${g}\\d{3})+(?:${d}\\d+)?|\\d+(?:${d}\\d+)?)`, "g"), group, decimal };
    numberSyntax.set(locale, syntax);
  }
  return syntax;
}

/** Splits "€ 1.240 per jaar" into its text around the numbers (the skeleton) and the numbers themselves. */
function parse(text: string, locale: Locale): Parsed {
  const { pattern, group, decimal } = syntaxFor(locale);
  const parts: string[] = [];
  const numbers: Num[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    parts.push(text.slice(last, match.index));
    const [whole, sign, digits] = match;
    const [int, fraction = ""] = digits.split(decimal);
    const value = Number(`${int.split(group).join("")}.${fraction || 0}`);
    numbers.push({ value: sign ? -value : value, decimals: fraction.length, grouped: int.includes(group), sign });
    last = match.index + whole.length;
  }
  parts.push(text.slice(last));
  return { skeleton: parts.join("\u0000"), parts, numbers };
}

function render(target: Parsed, from: Parsed, values: number[], locale: Locale) {
  return target.parts.reduce((text, part, i) => {
    if (i === 0) return part;
    const n = target.numbers[i - 1];
    const value = values[i - 1];
    const digits = new Intl.NumberFormat(intlLocale[locale], {
      minimumFractionDigits: n.decimals,
      maximumFractionDigits: n.decimals,
      useGrouping: n.grouped || from.numbers[i - 1].grouped,
    }).format(Math.abs(value));
    const sign = value < 0 && digits.replace(/[0.,\s]/g, "") ? n.sign || "-" : "";
    return text + sign + digits + part;
  }, "");
}

/** Counts how often `value` changed since mount (0 on the first render, so nothing animates on load). */
export function useChangeCount(value: unknown) {
  const [seen, setSeen] = useState({ value, count: 0 });
  if (Object.is(seen.value, value)) return seen.count;
  setSeen({ value, count: seen.count + 1 });
  return seen.count + 1;
}

/**
 * A value that animates when it changes: its numbers count to the new value ("€ 1.240" → "€ 1.580"),
 * other text slides in. Nothing animates on the first render or with reduced motion. Screen readers
 * only get the final value.
 */
export function AnimatedText({
  value,
  className = "",
  duration = defaultDuration,
}: {
  value: string;
  className?: string;
  /** Shorter for values that follow a dragged slider, so the number keeps up with the thumb. */
  duration?: number;
}) {
  const locale = useLocale();
  const [display, setDisplay] = useState(value);
  const [swap, setSwap] = useState(0);
  const previous = useRef({ value, locale });
  const shown = useRef<number[] | null>(null);
  const frame = useRef(0);
  const fallback = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const from = previous.current;
    if (from.value === value && from.locale === locale) return;
    previous.current = { value, locale };
    cancelAnimationFrame(frame.current);
    clearTimeout(fallback.current);

    const a = parse(from.value, locale);
    const b = parse(value, locale);
    const countable = from.locale === locale && a.skeleton === b.skeleton && b.numbers.length > 0;
    if (!countable || reducedMotion()) {
      shown.current = null;
      setDisplay(value);
      if (from.locale === locale && !reducedMotion()) setSwap((n) => n + 1);
      return;
    }

    const start = shown.current ?? a.numbers.map((n) => n.value);
    const t0 = performance.now();
    const finish = () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(fallback.current);
      shown.current = null;
      setDisplay(value);
    };
    // Browsers pause animation frames in background tabs and some embedded views; never leave an old value standing.
    fallback.current = setTimeout(finish, duration + 200);
    const tick = (now: number) => {
      const p = easeOut(Math.min(1, (now - t0) / duration));
      if (p >= 1) return finish();
      const current = b.numbers.map((n, i) => start[i] + (n.value - start[i]) * p);
      shown.current = current;
      setDisplay(render(b, a, current, locale));
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [value, locale, duration]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(fallback.current);
    },
    [],
  );

  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span key={swap} aria-hidden className={`tabular-nums ${swap ? "inline-block max-w-full motion-safe:animate-value-in" : ""}`}>
        {display}
      </span>
    </span>
  );
}

/** Lets non-text content (a label badge) slide in when `watch` changes, like AnimatedText does for text. */
export function SwapIn({ watch, children }: { watch: unknown; children: React.ReactNode }) {
  const count = useChangeCount(watch);
  return (
    <span key={count} className={count ? "inline-block motion-safe:animate-value-in" : "contents"}>
      {children}
    </span>
  );
}
