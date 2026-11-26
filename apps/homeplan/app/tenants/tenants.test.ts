import { existsSync } from "node:fs";
import { join } from "node:path";
import { createPlanModel, defaultCalc, optionalSteps } from "@sustainability/homescan";
import { tenantAssetsDir } from "@sustainability/tenants/vite";
import { describe, expect, it } from "vitest";

import { defineTenant, invalidCalcNumbers } from "./define";
import { registryProblems, tenants, tenantsBySlug } from "./registry";
import { tenantSchema, type Tenant } from "./schema";
import { missingTranslations } from "./translations";

/** WCAG relative luminance contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Local asset paths a tenant references: /tenants/… in the shared package, the rest under public/. */
const localAssets = (t: Tenant) =>
  [t.brand.favicon, t.brand.logo?.src, t.meta.ogImage, t.theme.fonts.stylesheet].filter(
    (p): p is string => !!p && p.startsWith("/"),
  );

describe("tenant registry", () => {
  it("has unique slugs and hosts", () => {
    expect(registryProblems()).toEqual([]);
  });
});

describe.each(tenants.map((t) => [t.slug, t] as const))("tenant %s", (_slug, tenant) => {
  it("passes the schema and has valid calc numbers", () => {
    expect(tenantSchema.safeParse(tenant).success).toBe(true);
    expect(invalidCalcNumbers(tenant.calc)).toEqual([]);
  });

  it("only references assets that exist", () => {
    for (const asset of localAssets(tenant)) {
      const file = asset.startsWith("/tenants/")
        ? join(tenantAssetsDir, asset.slice("/tenants/".length))
        : join(process.cwd(), "public", asset);
      expect(existsSync(file), `${asset} ontbreekt (${file})`).toBe(true);
    }
  });

  it("translates its texts (the default tenant fully; others warn and fall back to Dutch)", () => {
    const missing = missingTranslations(tenant);
    if (tenant.slug === "default") expect(missing).toEqual([]);
    else if (missing.length) console.warn(`Tenant ${tenant.slug} mist vertalingen (valt terug op NL):\n  ${missing.join("\n  ")}`);
  });

  it("keeps text readable (WCAG AA, 4.5:1)", () => {
    const c = tenant.theme.colors;
    const pairs: [string, string, string][] = [
      ["ink on surface", c.ink, c.surface],
      ["ink on white", c.ink, "#ffffff"],
      ["white on ink (primary button)", "#ffffff", c.ink],
      ["accent on ink (live estimate)", c.accent, c.ink],
      ["brandContrast on brand", c.brandContrast, c.brand],
      ["accentContrast on accent", c.accentContrast, c.accent],
      ["brand on white (links)", c.brand, "#ffffff"],
      ["muted on white", c.muted, "#ffffff"],
    ];
    for (const [name, fg, bg] of pairs) {
      expect(contrast(fg, bg), `${name}: ${fg} op ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("defineTenant", () => {
  it("rejects invalid overrides with a readable message", () => {
    expect(() =>
      defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, theme: { colors: { brand: "blue" } } }),
    ).toThrow(/theme\.colors\.brand/);
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, steps: ["battery"] })).toThrow(/zonnepanelen/);
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, calc: { ev: { chargerCost: -1 } } })).toThrow(
      /calc\.ev\.chargerCost/,
    );
  });

  it("rejects packages with measures that are switched off", () => {
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, steps: ["solar"] })).toThrow(/staat uit in steps/);
    const t = defineTenant({
      slug: "x",
      hosts: [],
      brand: { name: "X" },
      steps: ["solar"],
      packages: [{ id: "isoleren", name: "Isoleren", description: "Alleen isoleren.", required: ["facade"], optional: ["solar"], recommendWhen: null }],
    });
    expect(t.packages).toHaveLength(1);
  });

  it("rejects unknown keys, e.g. a typo", () => {
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, copy: { homeIntr: "Hoi" } } as never)).toThrow(
      /copy\.homeIntr: onbekende instelling/,
    );
  });

  it("merges a package with a default package's id over that package", () => {
    const t = defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, packages: [{ id: "warmtepomp", recommendWhen: null }] as never });
    expect(t.packages[0]).toMatchObject({ id: "warmtepomp", recommendWhen: null, required: expect.arrayContaining(["hp"]) });
  });

  it("merges deeply over the default tenant", () => {
    const t = defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, calc: { solar: { costFixed: 1 } } });
    expect(t.calc.solar.costFixed).toBe(1);
    expect(t.calc.solar.costPerPanel).toBe(320);
    expect(t.brand.favicon).toBe("/favicon.ico");
  });
});

describe("tenant packages", () => {
  it("recommends the heat network package only where a municipality has it", () => {
    const base = createPlanModel({ calc: defaultCalc, steps: optionalSteps, schemes: [] });
    const waddinxveen = tenantsBySlug.get("waddinxveen")!;
    const model = createPlanModel({ calc: waddinxveen.calc, steps: waddinxveen.steps, schemes: [], packages: waddinxveen.packages });
    const insulated = { ...model.defaults, year: 2000, label: "C" } as const;
    expect(model.selectionFor(insulated).active.id).toBe("warmtenet");
    expect(base.selectionFor({ ...base.defaults, year: 2000, label: "C" }).active.id).toBe("warmtepomp");
  });
});
