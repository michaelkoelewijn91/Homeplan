import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { createDefineTenant, deepMerge } from "./define";
import { municipalities } from "./municipalities";
import { createRegistry } from "./registry";
import { resolveTenant } from "./resolve";
import { baseTenantSchema, type BaseTenant } from "./schema";
import { defaultTheme, themeCss } from "./theme";
import { tenantAssetFiles, tenantAssetsDir } from "./vite";
import { missingTranslations } from "./translations";

const base: BaseTenant = baseTenantSchema.parse({
  slug: "default",
  hosts: [],
  locales: ["nl", "en"],
  brand: { name: "Base", logo: null, showName: true, favicon: "/favicon.ico", poweredBy: false },
  meta: { title: { nl: "Titel", en: "Title" }, description: { nl: "Omschrijving", en: "Description" }, ogImage: null },
  theme: {
    colors: {
      ink: "#15201a", brand: "#1e5b44", brandContrast: "#ffffff", accent: "#d8f07a", accentContrast: "#15201a",
      surface: "#f4f3ef", line: "#e1dfd8", muted: "#5b655f", danger: "#c81e1e", notice: "#fbf7e8",
      noticeLine: "#efe4bc", noticeInk: "#4a4322",
    },
    fonts: { sans: "sans-serif", display: "sans-serif", stylesheet: null },
  },
  copy: {
    help: null,
    footer: { text: null, links: [] },
    consent: { terms: null, privacy: null },
  },
});

const defineTenant = createDefineTenant(baseTenantSchema, base);
const alpha = defineTenant({ slug: "alpha", hosts: ["alpha.localhost"], brand: { name: "Alpha" } });
const beta = defineTenant({ slug: "beta", hosts: [], brand: { name: "Beta" }, meta: { title: "Alleen NL" } });
const registry = createRegistry([base, alpha, beta]);

const slugFor = (host: string, baseDomain?: string) => registry.forHost(host, baseDomain)?.slug;
const resolve = (url: string, options = {}) => resolveTenant(new Request(url), registry, options)?.slug ?? null;

describe("deepMerge", () => {
  it("merges objects, replaces arrays and keeps localized texts whole", () => {
    expect(deepMerge({ a: { b: 1, c: 2 }, l: [1, 2] }, { a: { b: 3 }, l: [9] })).toEqual({ a: { b: 3, c: 2 }, l: [9] });
    expect(deepMerge({ t: { nl: "a", en: "b" } }, { t: { nl: "c" } })).toEqual({ t: { nl: "c" } });
  });
});

describe("defineTenant", () => {
  it("merges over the base and rejects invalid overrides", () => {
    expect(alpha.brand.favicon).toBe("/favicon.ico");
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X" }, theme: { colors: { brand: "blue" } } })).toThrow(
      /theme\.colors\.brand/,
    );
  });

  it("rejects keys the schema does not know", () => {
    expect(() => defineTenant({ slug: "x", hosts: [], brand: { name: "X", nam: "Y" } })).toThrow(/brand\.nam: onbekende instelling/);
  });

  it("runs extra checks", () => {
    const strict = createDefineTenant(baseTenantSchema, base, (t) => (t.hosts.length ? [] : ["hosts: verplicht"]));
    expect(() => strict({ slug: "x", hosts: [], brand: { name: "X" } })).toThrow(/hosts: verplicht/);
  });
});

describe("registry", () => {
  it("has no problems for unique tenants and flags duplicates", () => {
    expect(registry.problems()).toEqual([]);
    expect(createRegistry([alpha, alpha]).problems()).toHaveLength(2);
  });

  it("maps <slug>.<base>, apex and www", () => {
    expect(slugFor("beta.example.nl", "example.nl")).toBe("beta");
    expect(slugFor("example.nl", "example.nl")).toBe("default");
    expect(slugFor("www.example.nl", "example.nl")).toBe("default");
  });

  it("returns nothing for unknown or nested subdomains and other domains", () => {
    expect(slugFor("onbekend.example.nl", "example.nl")).toBeUndefined();
    expect(slugFor("a.beta.example.nl", "example.nl")).toBeUndefined();
    expect(slugFor("beta.anders.nl", "example.nl")).toBeUndefined();
    expect(slugFor("beta.example.nl")).toBeUndefined();
  });

  it("prefers explicit hosts", () => {
    expect(slugFor("alpha.localhost", "example.nl")).toBe("alpha");
  });
});

describe("resolveTenant", () => {
  it("follows forced, dev param, host, fallback", () => {
    expect(resolve("https://alpha.localhost/", { forced: "beta" })).toBe("beta");
    expect(resolve("https://x.test/?tenant=alpha", { dev: true })).toBe("alpha");
    expect(resolve("https://x.test/?tenant=alpha")).toBeNull();
    expect(resolve("https://alpha.localhost:5173/")).toBe("alpha");
    expect(resolve("https://x.test/", { fallback: "default" })).toBe("default");
    expect(resolve("https://x.test/")).toBeNull();
    expect(resolve("https://x.test/", { forced: "nope" })).toBeNull();
  });

  it("only trusts x-forwarded-host when asked", () => {
    const request = new Request("https://x.test/", { headers: { "x-forwarded-host": "alpha.localhost" } });
    expect(resolveTenant(request, registry)).toBeNull();
    expect(resolveTenant(request, registry, { trustForwardedHost: true })?.slug).toBe("alpha");
  });
});

describe("themeCss and translations", () => {
  it("renders the theme as :root variables", () => {
    expect(themeCss(base)).toContain("--color-brand:#1e5b44");
  });

  it("lists missing translations", () => {
    expect(missingTranslations(base)).toEqual([]);
    expect(missingTranslations(beta)).toEqual(["meta.title (en)"]);
    expect(missingTranslations(base, [["extra", "Alleen NL"]])).toEqual(["extra (en)"]);
  });
});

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

describe.each(municipalities.map((m) => [m.slug, m] as const))("municipality %s", (slug, m) => {
  const tenant = defineTenant({ slug, hosts: [], brand: { name: m.name } });

  it("has a CBS gemeentecode", () => {
    expect(m.gemeentecode).toMatch(/^\d{4}$/);
  });

  it("merges into a valid tenant", () => {
    expect(tenant.brand.favicon).toBe(m.brand.favicon);
    expect(tenant.theme.colors.brand).toBe(m.theme.colors.brand);
    expect(tenant.copy.footer).toEqual(m.copy.footer ?? base.copy.footer);
  });

  it("only references assets that exist", () => {
    const local = [m.brand.favicon, m.brand.logo?.src, m.theme.fonts.stylesheet].filter((p): p is string => !!p?.startsWith("/tenants/"));
    for (const asset of local) {
      expect(existsSync(join(tenantAssetsDir, asset.slice("/tenants/".length))), `${asset} ontbreekt in packages/tenants/assets/`).toBe(true);
    }
  });

  it("keeps text readable (WCAG AA, 4.5:1)", () => {
    const c = { ...defaultTheme.colors, ...m.theme.colors };
    const pairs: [string, string, string][] = [
      ["ink on surface", c.ink, c.surface],
      ["white on ink", "#ffffff", c.ink],
      ["accent on ink", c.accent, c.ink],
      ["brandContrast on brand", c.brandContrast, c.brand],
      ["accentContrast on accent", c.accentContrast, c.accent],
      ["brand on white", c.brand, "#ffffff"],
      ["muted on white", c.muted, "#ffffff"],
    ];
    for (const [name, fg, bg] of pairs) expect(contrast(fg, bg), `${name}: ${fg} op ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("municipality list", () => {
  it("has unique slugs and every asset folder belongs to a municipality", () => {
    const slugs = municipalities.map((m) => m.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const file of tenantAssetFiles()) expect(slugs, file).toContain(file.split("/")[0]);
  });
});
