import { missingTranslations as missingBase, type TextEntry } from "@sustainability/tenants";

import type { Tenant } from "./schema";

/** Texts without a translation for one of the tenant's locales (they show in Dutch), as "path (locale)". */
export function missingTranslations(tenant: Tenant): string[] {
  const extra: TextEntry[] = [
    ["copy.homeIntro", tenant.copy.homeIntro],
    ["copy.wozHint", tenant.copy.wozHint],
    ["copy.disclaimer", tenant.copy.disclaimer],
    ...tenant.schemes.flatMap((s, i): TextEntry[] => [
      [`schemes[${i}].name`, s.name],
      [`schemes[${i}].description`, s.description],
    ]),
    ...tenant.packages.flatMap((p, i): TextEntry[] => [
      [`packages[${i}].name`, p.name],
      [`packages[${i}].description`, p.description],
    ]),
  ];
  return missingBase(tenant, extra);
}
