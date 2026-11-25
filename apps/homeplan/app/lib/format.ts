import { intlLocale, type Locale } from "~/i18n/config";
import { messages } from "~/i18n/messages";

/** Number, date and list formatters for one locale. Get them in components with `useFormat()`. */
function createFormat(locale: Locale) {
  const tag = intlLocale[locale];
  const euroFormat = new Intl.NumberFormat(tag, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const intFormat = new Intl.NumberFormat(tag, { maximumFractionDigits: 0 });
  const decimalFormat = new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const percentFormat = new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 });
  const listFormat = new Intl.ListFormat(tag, { type: "conjunction" });
  const dateShortFormat = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const dateNumericFormat = new Intl.DateTimeFormat(tag, { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });

  const decimal1 = (value: number) => decimalFormat.format(value);
  return {
    /** "€ 1.240" / "€1,240" */
    euro: (value: number) => euroFormat.format(Math.round(value)),
    /** "4.085" / "4,085" */
    int: (value: number) => intFormat.format(Math.round(value)),
    /** "4,3" / "4.3" */
    decimal1,
    /** "61%", clamped to 0–100% */
    percent: (ratio: number) => percentFormat.format(Math.max(0, Math.min(1, ratio))),
    /** "6,2 jaar" / "6.2 years", or "—" when there is no payback */
    years: (value: number | null) => (value === null ? "—" : messages[locale].common.years(decimal1(value))),
    /** "a, b en c" / "a, b and c" */
    list: (items: string[]) => listFormat.format(items),
    /** "3 mrt 2031" / "3 Mar 2031", from YYYY-MM-DD */
    dateShort: (iso: string) => dateShortFormat.format(new Date(iso)),
    /** "1-1-2025" / "01/01/2025", from YYYY-MM-DD */
    dateNumeric: (iso: string) => dateNumericFormat.format(new Date(iso)),
  };
}

export type Format = ReturnType<typeof createFormat>;

const formats = new Map<Locale, Format>();

export function formatFor(locale: Locale): Format {
  let format = formats.get(locale);
  if (!format) {
    format = createFormat(locale);
    formats.set(locale, format);
  }
  return format;
}
