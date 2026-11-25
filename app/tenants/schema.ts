import { z } from "zod";

import type { CalcConfig } from "~/config/calculation";
import { packageSchema } from "~/forms/building";
import { homePlanSchema, measureKeys, optionalSteps } from "~/forms/home-plan";
import { defaultLocale, locales } from "~/i18n/config";
import { localized } from "~/i18n/localized";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Gebruik een 6-cijferige hexkleur, bijv. #1e5b44");
const url = z.string().refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "Absolute URL of pad vanaf /");
const text = localized(z.string());
const requiredText = localized(z.string().min(1));
const link = z.object({ label: requiredText, url });

/** Base colour tokens; derived shades (hover, borders, panels) are computed in app/app.css. */
const themeColorsSchema = z.object({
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

const schemeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["subsidy", "loan"]),
  name: requiredText,
  description: text,
  url: url.nullable(),
  appliesTo: z.enum([...measureKeys, "any"]),
  amount: z.discriminatedUnion("type", [
    z.object({ type: z.literal("fixed"), value: z.number().nonnegative() }),
    z.object({ type: z.literal("percentage"), value: z.number().min(0).max(100), max: z.number().nonnegative().nullable() }),
  ]),
});

export const tenantSchema = z
  .object({
    /** url-safe id; assets live in public/tenants/<slug>/ */
    slug: z.string().regex(/^[a-z0-9-]+$/),
    /** hostnames (without port) that serve this tenant */
    hosts: z.array(z.string().min(1)),
    /** languages offered (Dutch at `/`, others at `/<locale>`); Dutch is always on */
    locales: z.array(z.enum(locales)).min(1).refine((l) => l.includes(defaultLocale), "Nederlands (nl) moet aan staan."),

    brand: z.object({
      /** name of the tool as shown in the header and title, e.g. "Verduurzamingscheck Utrecht" */
      name: requiredText,
      /** image logo; null shows the built-in house mark */
      logo: z.object({ src: url, alt: requiredText, height: z.number().positive() }).nullable(),
      /** show `name` next to the logo */
      showName: z.boolean(),
      favicon: url,
      /** small "Mogelijk gemaakt door Homeplan" line in the footer */
      poweredBy: z.boolean(),
    }),

    meta: z.object({
      title: requiredText,
      description: requiredText,
      ogImage: url.nullable(),
    }),

    theme: z.object({
      colors: themeColorsSchema,
      fonts: z.object({
        /** CSS font-family list for body text */
        sans: z.string().min(1),
        /** CSS font-family list for headings and numbers */
        display: z.string().min(1),
        /** stylesheet that loads the fonts (Google Fonts or self-hosted under /tenants/<slug>/); null = system fonts */
        stylesheet: url.nullable(),
      }),
      /** colour of the user's own home in the 3D scene (everything else is white clay); a soft pastel works best */
      houseColor: hex,
    }),

    copy: z.object({
      /** replaces the intro on the first step; null = standard text */
      homeIntro: text.nullable(),
      wozHint: text,
      /** extra sentence after the standard disclaimer on the overview */
      disclaimer: text.nullable(),
      /** call-to-action card on the overview, e.g. the municipal energy desk */
      help: z.object({ title: text, text, link }).nullable(),
      footer: z.object({ text: text.nullable(), links: z.array(link) }),
      /** consent line under the address fields; the words "gebruiksvoorwaarden" / "privacyverklaring" link here when set */
      consent: z.object({ terms: url.nullable(), privacy: url.nullable() }),
    }),

    /** energy measures that are available (solar, battery, heatPump, ev); the scan steps are always on */
    steps: z.array(z.enum(optionalSteps)),

    /** improvement packages; arrays replace the default, so a municipality lists all packages it wants */
    packages: z.array(packageSchema).min(1),

    /** full calc config after merging; numbers are checked in define.ts */
    calc: z.custom<CalcConfig>((v) => typeof v === "object" && v !== null),

    /** starting values for the form (e.g. a typical home type or WOZ value in this municipality) */
    inputDefaults: homePlanSchema.partial(),

    /** municipal subsidies and loans */
    schemes: z.array(schemeSchema),
  })
  .superRefine((t, ctx) => {
    if (t.steps.includes("battery") && !t.steps.includes("solar")) {
      ctx.addIssue({ code: "custom", path: ["steps"], message: "De batterijstap heeft de zonnepanelenstap nodig." });
    }
    const ids = t.schemes.map((s) => s.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", path: ["schemes"], message: "Regeling-id's moeten uniek zijn." });
    }
    const packageIds = t.packages.map((p) => p.id);
    if (new Set(packageIds).size !== packageIds.length) {
      ctx.addIssue({ code: "custom", path: ["packages"], message: "Pakket-id's moeten uniek zijn." });
    }
    const stepOf = { solar: "solar", battery: "battery", hp: "heatPump", ev: "ev" } as const;
    t.packages.forEach((p, index) => {
      for (const key of [...p.required, ...p.optional]) {
        const step = stepOf[key as keyof typeof stepOf];
        if (step && !t.steps.includes(step)) {
          ctx.addIssue({ code: "custom", path: ["packages", index], message: `Pakket "${p.id}" noemt "${key}", maar die maatregel staat uit in steps.` });
        }
      }
    });
  });

export type Tenant = z.infer<typeof tenantSchema>;

type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

/**
 * Every text field (brand, meta, copy, schemes, packages) is a plain string (Dutch) or `{ nl, en }`;
 * a missing English text falls back to Dutch.
 *
 * What a municipality file provides: only what differs from the default tenant.
 * Objects are merged deeply; arrays (hosts, steps, schemes, footer links) replace the default.
 */
export type TenantOverride = DeepPartial<Tenant> & Pick<Tenant, "slug" | "hosts"> & { brand: { name: string } };
