import type { CookingType, HeatingType, VentilationType } from "@sustainability/model";

// Small illustrations for the option cards in the step 4 detail dialogs, in the tenant's brand colours.

const soft = "var(--color-brand-soft)";
const frame = "flex h-[72px] items-center justify-center rounded-[10px] bg-surface";

/** Inner wall, insulation layer (to scale) and outer brick; empty when the part is absent. */
export function WallSection({ width }: { width?: number }) {
  return (
    <span aria-hidden className="flex h-[72px] justify-center rounded-[10px] bg-surface py-2">
      {width !== undefined && (
        <>
          <span className="w-3 bg-line-mid" />
          <span
            className="bg-[repeating-linear-gradient(135deg,var(--color-brand-soft)_0_4px,var(--color-brand)_4px_5.5px)] transition-[width] duration-300"
            style={{ width }}
          />
          <span className="w-[18px] bg-[repeating-linear-gradient(0deg,var(--color-line)_0_10px,var(--color-white)_10px_11.5px)]" />
        </>
      )}
    </span>
  );
}

/** Cross-section of the glazing: frame, panes and (for HR++ / triple) the coating. */
export function GlassSection({ panes, coated }: { panes: number; coated: boolean }) {
  return (
    <span aria-hidden className="flex h-[72px] justify-center rounded-[10px] bg-surface py-2">
      <span className="w-2.5 bg-line-mid" />
      <span className="flex gap-1.5 px-1.5">
        {Array.from({ length: panes }, (_, i) => (
          <span key={i} className={`w-1.5 bg-brand-soft ${coated ? "border-x-2 border-brand" : "border-x border-brand/60"}`} />
        ))}
      </span>
      <span className="w-2.5 bg-line-mid" />
    </span>
  );
}

function Svg({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden className={frame}>
      <svg viewBox="0 0 48 48" className="size-12 text-brand" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

const flame = (x: number, y: number, s = 1) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 -7c3 3 4.5 5.5 4.5 8a4.5 4.5 0 0 1-9 0c0-1.6.7-3 1.8-4.2.3 1.4 1 2.2 2 2.2C-.2 -2.6-.7-4.6 0-7z"
    fill={soft}
  />
);

/** Outdoor heat pump unit with its fan. */
const outdoorUnit = (x: number, y: number, w: number) => (
  <>
    <rect x={x} y={y} width={w} height={w * 0.75} rx={2.5} fill={soft} />
    <circle cx={x + w * 0.4} cy={y + w * 0.375} r={w * 0.25} />
    <path d={`M${x + w * 0.4} ${y + w * 0.2}v${w * 0.35}M${x + w * 0.24} ${y + w * 0.375}h${w * 0.32}`} />
    <path d={`M${x + w * 0.78} ${y + w * 0.2}v${w * 0.35}`} />
  </>
);

export function HeatingIllustration({ type }: { type: HeatingType }) {
  if (type === "heatPump") return <Svg>{outdoorUnit(6, 12, 36)}</Svg>;
  if (type === "hybrid")
    return (
      <Svg>
        <rect x={4} y={8} width={16} height={24} rx={2.5} fill={soft} />
        {flame(12, 22, 0.9)}
        {outdoorUnit(23, 20, 22)}
      </Svg>
    );
  return (
    <Svg>
      <rect x={12} y={5} width={24} height={34} rx={3} fill={soft} />
      {flame(24, 22, 1.3)}
      <path d="M18 39v4M30 39v4" />
    </Svg>
  );
}

export function VentilationIllustration({ type }: { type: VentilationType }) {
  if (type === "natural")
    return (
      <Svg>
        <rect x={6} y={8} width={20} height={32} rx={1.5} fill={soft} />
        <path d="M6 18h20" />
        <path d="M30 14c4 0 4 4 8 4s4-4 8-4M30 24c4 0 4 4 8 4s4-4 8-4" />
      </Svg>
    );
  if (type === "balanced")
    return (
      <Svg>
        <rect x={10} y={10} width={28} height={28} rx={3} fill={soft} />
        <path d="M10 10l28 28M38 10L10 38" />
        <path d="M2 17h6M2 31h6M40 17h6M40 31h6" />
      </Svg>
    );
  if (type === "decentral")
    return (
      <Svg>
        <path d="M6 6v36" strokeWidth={3} />
        <rect x={12} y={14} width={24} height={20} rx={3} fill={soft} />
        <circle cx={24} cy={24} r={5} />
        <path d="M40 20h5M40 28h5" />
      </Svg>
    );
  // mechanical and demand: an exhaust fan, demand with a CO₂ sensor
  return (
    <Svg>
      <circle cx={20} cy={24} r={13} fill={soft} />
      <path d="M20 24c0-6 4-8 7-7M20 24c-5 3-9 1-9-2M20 24c5 3 5 7 2 9" />
      <circle cx={20} cy={24} r={1.5} fill="currentColor" />
      {type === "demand" ? (
        <>
          <rect x={36} y={8} width={10} height={14} rx={2} fill={soft} />
          <circle cx={41} cy={15} r={1.5} fill="currentColor" />
        </>
      ) : (
        <path d="M37 24h8M41 20l4 4-4 4" />
      )}
    </Svg>
  );
}

export function CookingIllustration({ type }: { type: CookingType }) {
  return (
    <Svg>
      <rect x={4} y={30} width={40} height={10} rx={2} fill={soft} />
      {type === "gas" && (
        <>
          {flame(16, 23, 0.9)}
          {flame(32, 23, 0.9)}
        </>
      )}
      {type === "electric" && <path d="M10 25c0-4 12-4 12 0M26 25c0-4 12-4 12 0" strokeWidth={2.5} />}
      {type === "induction" && (
        <>
          <ellipse cx={16} cy={25} rx={7} ry={2.5} />
          <ellipse cx={32} cy={25} rx={7} ry={2.5} />
          <path d="M14 12c-2 2 2 4 0 6M18 12c-2 2 2 4 0 6M30 12c-2 2 2 4 0 6M34 12c-2 2 2 4 0 6" />
        </>
      )}
    </Svg>
  );
}

export function ShowerIllustration({ recovery }: { recovery: boolean }) {
  return (
    <Svg>
      <path d="M8 6h10v6" />
      <path d="M10 16h16l-3-4H13z" fill={soft} />
      <path d="M14 20v3M18 20v3M22 20v3M16 26v3M20 26v3" />
      <path d="M18 34v10" strokeWidth={3} />
      {recovery && <path d="M18 36c6 0 6 2 12 2s6-2 12-2M18 41c6 0 6 2 12 2s6-2 12-2" />}
      {recovery && <path d="M42 30v14" />}
    </Svg>
  );
}
