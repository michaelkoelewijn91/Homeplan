import { z } from "zod";

import { defaultLocale, localized, locales } from "./i18n";

export const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Gebruik een 6-cijferige hexkleur, bijv. #1e5b44");
export const url = z.string().refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "Absolute URL of pad vanaf /");
export const text = localized(z.string());
export const requiredText = localized(z.string().min(1));
export const link = z.object({ label: requiredText, url });

/** Base colour tokens; derived shades (hover, borders, panels) are computed in the app's CSS. */
export const themeColorsSchema = z.object({
  /** main text and dark surfaces (primary button, live estimate panel) — must be dark */
  ink: hex,
  /** brand colour: progress, links, active step, highlights */
  brand: hex,
  /** text on top of `brand` */
  brandContrast: hex,
  /** accent on dark surfaces: big numbers, badges, 3D highlight */
  accent: hex,
  /** text on top of `accent` */
  accentContrast: hex,
  /** page background */
  surface: hex,
  line: hex,
  muted: hex,
  danger: hex,
  notice: hex,
  noticeLine: hex,
  noticeInk: hex,
});

export const themeSchema = z.object({
  colors: themeColorsSchema,
  fonts: z.object({
    /** CSS font-family list for body text */
    sans: z.string().min(1),
    /** CSS font-family list for headings and numbers */
    display: z.string().min(1),
    /** stylesheet that loads the fonts (Google Fonts or self-hosted under /tenants/<slug>/); null = system fonts */
    stylesheet: url.nullable(),
  }),
});

/** Municipal texts and links every app shows; apps `.extend()` this with their own copy. */
export const copySchema = z.object({
  /** call-to-action card, e.g. the municipal energy desk */
  help: z.object({ title: text, text, link }).nullable(),
  footer: z.object({ text: text.nullable(), links: z.array(link) }),
  /** consent line under forms; the words "gebruiksvoorwaarden" / "privacyverklaring" link here when set */
  consent: z.object({ terms: url.nullable(), privacy: url.nullable() }),
});

/**
 * The app-agnostic part of a tenant: identity, languages, brand, meta, theme and copy.
 * Apps `.extend()` this with their own fields (calc, steps, …) and extend `theme` / `copy` with `themeSchema.extend()` / `copySchema.extend()`.
 */
export const baseTenantShape = {
  /** url-safe id; matches the shared municipality (municipalities/<slug>.ts, assets in packages/tenants/assets/<slug>/) */
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** hostnames (without port) that serve this tenant */
  hosts: z.array(z.string().min(1)),
  /** languages offered (Dutch at `/`, others at `/<locale>`); Dutch is always on */
  locales: z.array(z.enum(locales)).min(1).refine((l) => l.includes(defaultLocale), "Nederlands (nl) moet aan staan."),

  brand: z.object({
    /** name of the tool as shown in the header and title, e.g. "Verduurzamingscheck Utrecht" */
    name: requiredText,
    /** image logo; null shows the built-in mark */
    logo: z.object({ src: url, alt: requiredText, height: z.number().positive() }).nullable(),
    /** show `name` next to the logo */
    showName: z.boolean(),
    favicon: url,
    /** small "Mogelijk gemaakt door …" line in the footer */
    poweredBy: z.boolean(),
  }),

  meta: z.object({
    title: requiredText,
    description: requiredText,
    ogImage: url.nullable(),
  }),

  theme: themeSchema,

  copy: copySchema,
};

export const baseTenantSchema = z.object(baseTenantShape);

export type BaseTenant = z.infer<typeof baseTenantSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type ThemeColors = Theme["colors"];

export type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

/**
 * Every text field is a plain string (Dutch) or `{ nl, en }`; a missing English text falls back to Dutch.
 *
 * What a municipality file provides: only what differs from the default tenant.
 * Objects are merged deeply; arrays (hosts, steps, schemes, footer links) replace the default.
 */
export type TenantOverride<T extends BaseTenant> = DeepPartial<T> & Pick<T, "slug" | "hosts"> & { brand: { name: string } };

/** Like `DeepPartial`, but every object also accepts keys the base tenant does not know (an app's own fields). */
type OpenPartial<T> = T extends readonly unknown[]
  ? T | unknown[]
  : T extends object
    ? { [K in keyof T]?: OpenPartial<T[K]> } & { [key: string]: unknown }
    : T;

/**
 * One app's settings for a municipality (`homeplan` / `ecoscope` in municipalities/<slug>.ts): only what differs from that
 * app's default tenant. The shared fields are typed here; app-only fields (Homeplan's `calc`, `steps`, `schemes`, …)
 * are checked by the app's own schema when it builds the tenant, and unknown keys are rejected there.
 */
export type AppTenantConfig = OpenPartial<Omit<BaseTenant, "slug" | "hosts">> & { hosts: string[]; brand: { name: string } };
