import { defaultTheme } from "@sustainability/tenants";

import { tenantSchema, type Tenant } from "./schema";

/** The base product ("Ecoscope"); every municipality is merged on top of it. */
export const defaultTenant: Tenant = tenantSchema.parse({
  slug: "default",
  hosts: [],
  locales: ["nl"],
  brand: { name: "Ecoscope", logo: null, showName: true, favicon: "/favicon.ico", poweredBy: false },
  meta: { title: "Ecoscope", description: "Ecoscope", ogImage: null },
  theme: defaultTheme,
  copy: { help: null, footer: { text: null, links: [] }, consent: { terms: null, privacy: null } },
});
