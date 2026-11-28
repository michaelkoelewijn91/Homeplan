import { describe, expect, it } from "vitest";

import { isResidential, roofShapes } from "./bag";
import { cbsItems } from "./endpoints";

describe("isResidential", () => {
  it("finds woonfunctie among several uses", () => expect(isResidential("winkelfunctie,woonfunctie")).toBe(true));
  it("is false without it", () => expect(isResidential("kantoorfunctie")).toBe(false));
  it("is false when unknown", () => expect(isResidential(null)).toBe(false));
});

describe("roofShapes", () => {
  it("maps the 3DBAG daktypes", () => expect(roofShapes["multiple horizontal"]).toBe("multiple flat"));
  it("leaves unknown types out", () => expect(roofShapes["could not detect"]).toBeUndefined());
});

it("builds the CBS collection URL", () => expect(cbsItems("wijken")).toMatch(/wijken-en-buurten-\d{4}\/ogc\/v1\/collections\/wijken\/items$/));
