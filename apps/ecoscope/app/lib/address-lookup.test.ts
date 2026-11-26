import { describe, expect, it } from "vitest";

import { addressSearchSchema, locationIdSchema } from "./address-lookup";
import { cleanQuery, parsePoint } from "./address-lookup.server";

describe("addressSearchSchema", () => {
  it("accepts an address or postcode", () => {
    expect(addressSearchSchema.safeParse("2719HV").success).toBe(true);
    expect(addressSearchSchema.safeParse(" Hazelaarzoom 4, Zoetermeer ").success).toBe(true);
  });
  it("rejects empty or very long input", () => {
    expect(addressSearchSchema.safeParse("   ").success).toBe(false);
    expect(addressSearchSchema.safeParse("a".repeat(101)).success).toBe(false);
  });
});

describe("locationIdSchema", () => {
  it("accepts adres and postcode ids", () => {
    expect(locationIdSchema.safeParse("adr-f8cb40ed23cf25567b07b7efa3cd99f9").success).toBe(true);
    expect(locationIdSchema.safeParse("pcd-8104ee8c3aa49944c7f7736106240dc8").success).toBe(true);
  });
  it("rejects anything else", () => expect(locationIdSchema.safeParse("gem-8104ee8c3aa49944c7f7736106240dc8").success).toBe(false));
});

describe("cleanQuery", () => {
  it("keeps address text", () => expect(cleanQuery("  's-Gravenweg 12-A,  Rotterdam ")).toBe("'s-Gravenweg 12-A, Rotterdam"));
  it("drops Solr syntax", () => expect(cleanQuery('postcode:2719HV* OR "x"')).toBe("postcode 2719HV OR x"));
});

describe("parsePoint", () => {
  it("reads a WKT point", () => expect(parsePoint("POINT(4.46683536 52.04126264)")).toEqual([4.46683536, 52.04126264]));
  it("returns null for anything else", () => expect(parsePoint("LINESTRING(1 2, 3 4)")).toBeNull());
});
