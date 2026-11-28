import { Area, AreaChart, Bar as RechartsBar, BarChart, CartesianGrid, Label, LabelList, Pie, PieChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "./ui/chart";

/**
 * Charts for the overzicht in the style of the shadcn charts (https://ui.shadcn.com/charts): the shadcn chart
 * (`./ui/chart`, Recharts underneath) in shadcn cards, with its palette (`chart(1…5)`, the `--color-chart-*` tokens),
 * light grid lines and muted axes. Unlike shadcn's defaults the value stands at each bar, so it reads without hover.
 */

const number = new Intl.NumberFormat("nl-NL");
const whole = (value: number) => number.format(Math.round(value));

/** A colour of the shadcn chart palette, 1 (light) to 5 (dark). */
export const chart = (n: 1 | 2 | 3 | 4 | 5) => `var(--color-chart-${n})`;
const defaultColor = chart(2);

/** A shadcn card: title and description on top, the chart, and an optional footer (a trend, a source). */
export function Card({
  title,
  note,
  footer,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-6 rounded-xl border border-line-soft bg-white py-6 shadow-sm ${className}`}>
      <header className="flex flex-col gap-1.5 px-6">
        <h3 className="leading-none font-semibold">{title}</h3>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </header>
      <div className="px-6">{children}</div>
      {footer && <footer className="flex flex-col items-start gap-2 px-6 text-sm">{footer}</footer>}
    </section>
  );
}

/** A big number with what it is, in a shadcn card. */
export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-line-soft bg-white px-6 py-5 shadow-sm">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-display text-3xl leading-tight font-bold tracking-tight tabular-nums">{value}</span>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  );
}

/** A footer trend line as on the shadcn cards: the change with an arrow, and what it is about below. */
export function Trend({ change, text, note }: { change: number; text: string; note?: string }) {
  const down = change < 0;
  return (
    <>
      <span className="flex items-center gap-2 leading-none font-medium">
        {text}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {down ? <path d="M22 17l-8.5-8.5-5 5L2 7M16 17h6v-6" /> : <path d="M22 7l-8.5 8.5-5-5L2 17M16 7h6v6" />}
        </svg>
      </span>
      {note && <span className="leading-none text-muted-foreground">{note}</span>}
    </>
  );
}

/** Tooltip row: a swatch, the series' name and its value as `format` writes it. */
const tooltipFormatter =
  (config: ChartConfig, format: (value: number) => string) =>
  (value: unknown, name: unknown, item: { color?: string; payload?: { fill?: string } }) => (
    <div className="flex w-full items-center gap-2">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[2px]" style={{ background: item.payload?.fill ?? item.color }} />
      <span className="text-muted-foreground">{config[String(name)]?.label ?? String(name)}</span>
      <span className="ml-auto pl-3 font-mono font-medium text-foreground tabular-nums">{format(Number(value))}</span>
    </div>
  );

type LabelProps = { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: unknown };
const num = (value: number | string | undefined) => Number(value ?? 0);

/**
 * The label's value (already formatted) as plain SVG text on one line: Recharts' own labels wrap to the bar's width.
 * `at`: after the bar's end (horizontal bars) or above it (columns, area points). An empty value draws nothing.
 */
const valueLabel =
  (at: "right" | "top") =>
  ({ x, y, width, height, value }: LabelProps) => {
    if (!value) return null;
    const [left, top, w, h] = [num(x), num(y), num(width), num(height)];
    return at === "right" ? (
      <text x={left + w + 8} y={top + h / 2} dominantBaseline="central" className="fill-foreground text-xs font-medium">
        {String(value)}
      </text>
    ) : (
      <text x={left + w / 2} y={top - 10} textAnchor="middle" className="fill-foreground text-xs font-medium">
        {String(value)}
      </text>
    );
  };

export type Bar = { naam: string; waarde: number; kleur?: string; /** A paler second part, stacked after `waarde`. */ extra?: number };

const rowHeight = 34;

/**
 * Horizontal bars ("Bar Chart - Horizontal"), one per row, scaled to the largest; the value after each. `format`
 * writes the value (default: a whole number). Rows with 0 (and no `extra`) are left out. With
 * `extra` on some row, a second, paler part stacks after `waarde` (`labels` names both parts in the tooltip).
 */
export function HBars({
  rows,
  format = whole,
  label,
  labels = { waarde: "Woningen", extra: "Geschat" },
}: {
  rows: Bar[];
  format?: (value: number) => string;
  label: string;
  labels?: { waarde: string; extra?: string };
}) {
  rows = rows.filter(({ waarde, extra = 0 }) => waarde + extra > 0);
  // The total goes after the last part that has a width: the paler one where there is one.
  const data = rows.map(({ naam, waarde, kleur = defaultColor, extra = 0 }) => ({
    naam,
    waarde,
    extra,
    fill: kleur,
    labelWaarde: extra > 0 ? "" : format(waarde),
    labelExtra: extra > 0 ? format(waarde + extra) : "",
  }));
  const stacked = data.some(({ extra }) => extra > 0);
  const config = { waarde: { label: labels.waarde }, extra: { label: labels.extra } } satisfies ChartConfig;
  // Room for the longest category name at 12px, within limits.
  const axisWidth = Math.min(190, Math.max(48, ...rows.map(({ naam }) => naam.length * 7.4 + 14)));
  return (
    <ChartContainer config={config} role="img" aria-label={label} className="aspect-auto w-full" style={{ height: rows.length * rowHeight + 4 }}>
      <BarChart accessibilityLayer data={data} layout="vertical" barCategoryGap={6} margin={{ top: 0, right: 72, bottom: 0, left: 0 }}>
        <XAxis type="number" hide domain={[0, (max: number) => Math.max(1, max)]} />
        <YAxis type="category" dataKey="naam" width={axisWidth} tickLine={false} axisLine={false} tickMargin={10} interval={0} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={tooltipFormatter(config, format)} />} />
        <RechartsBar dataKey="waarde" stackId="a" radius={stacked ? [5, 0, 0, 5] : 5}>
          <LabelList dataKey="labelWaarde" content={valueLabel("right")} />
        </RechartsBar>
        {stacked && (
          <RechartsBar dataKey="extra" stackId="a" fillOpacity={0.4} radius={[0, 5, 5, 0]}>
            <LabelList dataKey="labelExtra" content={valueLabel("right")} />
          </RechartsBar>
        )}
      </BarChart>
    </ChartContainer>
  );
}

/**
 * An ordered series as a filled area ("Area Chart - Gradient"): periods or years on the x-axis, a dot and the value
 * at each point.
 */
export function AreaTrend({
  rows,
  label,
  serie,
  format = whole,
  color = defaultColor,
}: {
  rows: { naam: string; waarde: number }[];
  label: string;
  /** What the values are, for the tooltip. */
  serie: string;
  format?: (value: number) => string;
  color?: string;
}) {
  const config = { waarde: { label: serie, color } } satisfies ChartConfig;
  // No label at a zero: the line at the bottom says enough.
  const data = rows.map(({ naam, waarde }) => ({ naam, waarde, label: waarde ? format(waarde) : "" }));
  const gradient = `fill-${label.replace(/\W+/g, "-")}`;
  return (
    <ChartContainer config={config} role="img" aria-label={label} className="aspect-auto h-56 w-full">
      <AreaChart accessibilityLayer data={data} margin={{ top: 24, right: 16, bottom: 0, left: 16 }}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-waarde)" stopOpacity={0.8} />
            <stop offset="95%" stopColor="var(--color-waarde)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="naam" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={8} />
        <YAxis hide domain={[0, (max: number) => Math.max(1, max)]} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" formatter={tooltipFormatter(config, format)} />} />
        <Area dataKey="waarde" type="monotone" fill={`url(#${gradient})`} fillOpacity={0.4} stroke="var(--color-waarde)" strokeWidth={2} dot={{ fill: "var(--color-waarde)", r: 3 }}>
          <LabelList dataKey="label" content={valueLabel("top")} />
        </Area>
      </AreaChart>
    </ChartContainer>
  );
}

export type Slice = { naam: string; waarde: number; kleur: string };

/**
 * A donut ("Pie Chart - Donut with Text"): the total in the middle with what it counts, the parts in a legend below
 * (in shadcn's legend style).
 * Empty parts are left out of the ring and the legend.
 */
export function Donut({ parts, label, eenheid = "woningen" }: { parts: Slice[]; label: string; eenheid?: string }) {
  const total = parts.reduce((sum, { waarde }) => sum + waarde, 0);
  const data = parts.filter(({ waarde }) => waarde > 0).map(({ naam, waarde, kleur }) => ({ naam, waarde, fill: kleur }));
  const config = Object.fromEntries(parts.map(({ naam, waarde }) => [naam, { label: `${naam} (${whole(waarde)})` }])) satisfies ChartConfig;
  return (
    <div className="flex flex-col items-center gap-3">
    <ChartContainer config={config} role="img" aria-label={label} className="aspect-square w-full max-w-[220px]">
      <PieChart>
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="naam" formatter={tooltipFormatter(config, whole)} />} />
        {/* Radii relative to the chart, so a narrow card never cuts the ring. */}
        <Pie data={data} dataKey="waarde" nameKey="naam" innerRadius="62%" outerRadius="92%" strokeWidth={4} stroke="#fff">
          <Label
            content={({ viewBox }) => {
              if (!viewBox || !("cx" in viewBox)) return null;
              const { cx = 0, cy = 0 } = viewBox;
              // Two texts, each centred on its own line: `dominant-baseline` doesn't carry over to a <tspan>.
              return (
                <g>
                  <text x={cx} y={cy - 6} textAnchor="middle" dominantBaseline="central" className="fill-foreground text-3xl font-bold">
                    {whole(total)}
                  </text>
                  <text x={cx} y={cy + 18} textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground text-xs">
                    {eenheid}
                  </text>
                </g>
              );
            }}
          />
        </Pie>
      </PieChart>
    </ChartContainer>
    {/* Below the chart, not inside it: inside, it shrinks the ring off the centre where the text goes. */}
    <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
      {parts.filter(({ waarde }) => waarde > 0).map(({ naam, waarde, kleur }) => (
        <li key={naam} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-[2px]" style={{ background: kleur }} />
          {naam} ({whole(waarde)})
        </li>
      ))}
    </ul>
    </div>
  );
}

/** Today against after the package as two columns ("Bar Chart - Label"). The trend goes in the card's footer. */
export function Compare({ nu, na, format, label }: { nu: number; na: number; format: (value: number) => string; label: string }) {
  const config = { waarde: { label: "Per jaar" } } satisfies ChartConfig;
  const data = [
    { naam: "Nu", waarde: nu, fill: chart(1), label: format(nu) },
    { naam: "Na het pakket", waarde: na, fill: chart(3), label: format(na) },
  ];
  return (
    <ChartContainer config={config} role="img" aria-label={label} className="aspect-auto h-52 w-full">
      <BarChart accessibilityLayer data={data} margin={{ top: 26, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="naam" tickLine={false} axisLine={false} tickMargin={10} />
        <YAxis hide domain={[0, (max: number) => Math.max(1, max)]} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel formatter={tooltipFormatter(config, format)} />} />
        <RechartsBar dataKey="waarde" radius={8} maxBarSize={80}>
          <LabelList dataKey="label" content={valueLabel("top")} />
        </RechartsBar>
      </BarChart>
    </ChartContainer>
  );
}

/** The footer of a now-vs-after card: the change in %, and in units. */
export function CompareTrend({ nu, na, format }: { nu: number; na: number; format: (value: number) => string }) {
  const change = nu > 0 ? Math.round(((na - nu) / nu) * 100) : 0;
  if (change === 0) return <span className="leading-none text-muted-foreground">Geen verandering</span>;
  return (
    <Trend
      change={change}
      text={`${change < 0 ? "Daalt" : "Stijgt"} met ${Math.abs(change)}%`}
      note={`${change < 0 ? "−" : "+"}${format(Math.abs(na - nu))} per jaar, alle woningen samen`}
    />
  );
}
