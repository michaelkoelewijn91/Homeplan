import { describe, expect, it } from "vitest";

import { tenantForHost } from "./resolve.server";

const slugFor = (host: string, base?: string) => tenantForHost(host, base)?.slug;

describe("tenantForHost", () => {
  it("maps <slug>.<base> to that tenant", () => {
    expect(slugFor("kaag-en-braassem.homeplan.nl", "homeplan.nl")).toBe("kaag-en-braassem");
    expect(slugFor("duinwijk.homeplan.nl", "homeplan.nl")).toBe("duinwijk");
  });

  it("maps the apex and www to the default tenant", () => {
    expect(slugFor("homeplan.nl", "homeplan.nl")).toBe("default");
    expect(slugFor("www.homeplan.nl", "homeplan.nl")).toBe("default");
  });

  it("returns nothing for unknown or nested subdomains and other domains", () => {
    expect(slugFor("onbekend.homeplan.nl", "homeplan.nl")).toBeUndefined();
    expect(slugFor("a.duinwijk.homeplan.nl", "homeplan.nl")).toBeUndefined();
    expect(slugFor("duinwijk.anders.nl", "homeplan.nl")).toBeUndefined();
    expect(slugFor("duinwijk.homeplan.nl")).toBeUndefined();
  });

  it("prefers explicit hosts", () => {
    expect(slugFor("verduurzamen.duinwijk.example", "homeplan.nl")).toBe("duinwijk");
    expect(slugFor("kaag-en-braassem.localhost")).toBe("kaag-en-braassem");
  });
});
