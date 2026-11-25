import { createRegistry, municipalities } from "@sustainability/tenants";

import { defineTenant } from "./define";
import { defaultTenant } from "./default";
import type { Tenant } from "./schema";

/**
 * One tenant per shared municipality: logo, favicon, theme, help and footer come from the package,
 * so a municipality added there shows up here automatically.
 */
const municipalTenants = municipalities.map((m) =>
  defineTenant({
    slug: m.slug,
    hosts: [`${m.slug}.localhost`],
    brand: { name: "Ecoscope", showName: true },
    meta: { title: `Ecoscope ${m.name}`, description: `Ecoscope voor de gemeente ${m.name}.` },
  }),
);

export const registry = createRegistry<Tenant>([defaultTenant, ...municipalTenants]);

export const { tenants, problems: registryProblems } = registry;
