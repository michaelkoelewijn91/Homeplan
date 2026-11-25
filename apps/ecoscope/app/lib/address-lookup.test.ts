import { describe, expect, it } from "vitest";

import { addressQuerySchema, formatPostcode } from "./address-lookup";
import { additionFilter, parsePoint } from "./address-lookup.server";

describe("addressQuerySchema", () => {
  it("accepts a postcode with or without space", () => {
    expect(addressQuerySchema.safeParse({ postcode: "2719HV", houseNumber: "4", houseNumberAddition: "" }).success).toBe(true);
    expect(addressQuerySchema.safeParse({ postcode: "2719 hv", houseNumber: "4", houseNumberAddition: "A" }).success).toBe(true);
  });
  it("rejects bad input", () => {
    expect(addressQuerySchema.safeParse({ postcode: "0719HV", houseNumber: "4", houseNumberAddition: "" }).success).toBe(false);
    expect(addressQuerySchema.safeParse({ postcode: "2719HV", houseNumber: "4a", houseNumberAddition: "" }).success).toBe(false);
    expect(addressQuerySchema.safeParse({ postcode: "2719HV", houseNumber: "4", houseNumberAddition: 'A"' }).success).toBe(false);
  });
});

describe("formatPostcode", () => {
  it("adds the space and uppercases", () => expect(formatPostcode(" 2719hv")).toBe("2719 HV"));
});

describe("additionFilter", () => {
  it("matches no addition", () => expect(additionFilter("")).toBe("*:* -huisletter:[* TO *] -huisnummertoevoeging:[* TO *]"));
  it("matches a letter as huisletter or toevoeging", () =>
    expect(additionFilter("B")).toBe('huisnummertoevoeging:"B" OR huisletter:"B"'));
  it("splits a letter + number", () =>
    expect(additionFilter("S27")).toBe('huisnummertoevoeging:"S27" OR (huisletter:"S" AND huisnummertoevoeging:"27")'));
});

describe("parsePoint", () => {
  it("reads a WKT point", () => expect(parsePoint("POINT(4.46683536 52.04126264)")).toEqual([4.46683536, 52.04126264]));
  it("returns null for anything else", () => expect(parsePoint("LINESTRING(1 2, 3 4)")).toBeNull());
});
