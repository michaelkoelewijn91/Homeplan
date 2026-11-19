const euroFormat = new Intl.NumberFormat("nl-NL", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const centsFormat = new Intl.NumberFormat("nl-NL", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const intFormat = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat("nl-NL", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const percentFormat = new Intl.NumberFormat("nl-NL", {
  style: "percent",
  maximumFractionDigits: 0,
});

/** "€ 1.240" */
export const euro = (value: number) => euroFormat.format(Math.round(value));
/** "€ 0,07" — for tariffs */
export const euroCents = (value: number) => centsFormat.format(value);
/** "4.085" */
export const int = (value: number) => intFormat.format(Math.round(value));
/** "4,3" */
export const decimal1 = (value: number) => decimalFormat.format(value);
/** "61%", clamped to 0–100% */
export const percent = (ratio: number) =>
  percentFormat.format(Math.max(0, Math.min(1, ratio)));
/** "6,2 jaar", or "—" when there is no payback */
export const years = (value: number | null) =>
  value === null ? "—" : `${decimal1(value)} jaar`;
