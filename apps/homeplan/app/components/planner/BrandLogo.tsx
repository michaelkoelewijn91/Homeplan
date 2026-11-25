import { useLocalized } from "~/i18n/context";
import type { Tenant } from "~/tenants/schema";
import { LogoIcon } from "./icons";

/** Header logo: the tenant's image logo, or the built-in house mark, optionally followed by the tool name. */
export function BrandLogo({ brand }: { brand: Tenant["brand"] }) {
  const l = useLocalized();
  const name = brand.showName && (
    <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">{l(brand.name)}</span>
  );
  return (
    <div className="flex items-center gap-3">
      {brand.logo ? (
        <img
          src={brand.logo.src}
          alt={brand.showName ? "" : l(brand.logo.alt)}
          style={{ height: brand.logo.height }}
          className="w-auto"
        />
      ) : (
        <div className="grid size-9 place-items-center rounded-[10px] bg-ink text-accent" aria-hidden={brand.showName}>
          <LogoIcon size={20} />
        </div>
      )}
      {name}
    </div>
  );
}
