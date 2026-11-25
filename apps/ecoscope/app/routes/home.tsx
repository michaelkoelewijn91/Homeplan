import { useState } from "react";

import { AddressCheck } from "~/components/AddressCheck";
import { WijkMap } from "~/components/WijkMap";
import type { AddressResult } from "~/lib/address-lookup";
import { nl, useTenant } from "~/tenants/context";

export default function Home() {
  const { brand, copy, meta } = useTenant();
  const [found, setFound] = useState<Extract<AddressResult, { status: "found" }> | null>(null);
  // The clicked woning (BAG pand id). Its details come in a later feature.
  const [selectedPand, setSelectedPand] = useState<string | null>(null);
  return (
    <div className="flex min-h-screen flex-col font-sans">
      <title>{nl(meta.title)}</title>
      <meta name="description" content={nl(meta.description)} />
      <header className="border-b border-line bg-white">
        <div className="container mx-auto flex items-center gap-3 p-4">
          {brand.logo && <img src={brand.logo.src} alt={nl(brand.logo.alt)} style={{ height: brand.logo.height }} />}
          {brand.showName && <span className="font-display text-lg font-semibold text-brand">{nl(brand.name)}</span>}
        </div>
      </header>

      <main className="container mx-auto flex-1 p-4 pt-16">
        <h1 className="font-display text-3xl font-bold text-ink">{nl(brand.name)}</h1>
        <section className="mt-8 flex flex-col gap-6">
          <AddressCheck
            onFound={(result) => {
              setFound(result);
              setSelectedPand(null);
            }}
          />
          <WijkMap found={found} selectedId={selectedPand} onSelect={setSelectedPand} />
        </section>
        {copy.help && (
          <section className="mt-8 max-w-xl rounded-lg bg-ink p-6 text-white">
            <h2 className="font-display text-lg font-semibold">{nl(copy.help.title)}</h2>
            <p className="mt-1 text-sm opacity-90">{nl(copy.help.text)}</p>
            <a href={copy.help.link.url} className="mt-4 inline-block rounded bg-accent px-4 py-2 font-semibold text-accent-contrast">
              {nl(copy.help.link.label)}
            </a>
          </section>
        )}
      </main>

      {(copy.footer.text || copy.footer.links.length > 0) && (
        <footer className="border-t border-line p-4 text-sm text-muted">
          <div className="container mx-auto flex flex-wrap gap-4">
            {copy.footer.text && <span>{nl(copy.footer.text)}</span>}
            {copy.footer.links.map((link) => (
              <a key={link.url} href={link.url} className="text-brand underline">
                {nl(link.label)}
              </a>
            ))}
          </div>
        </footer>
      )}
    </div>
  );
}
