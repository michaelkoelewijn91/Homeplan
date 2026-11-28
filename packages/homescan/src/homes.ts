import type { CookingType, GlassType, HeatingType, InsulationLevel, VentilationType } from "./building";
import type { BaseLabel } from "./calculation";
import type { HomeType } from "./plan";

/**
 * Aannames per bouwperiode en per woningtype (modelwoning), op één plek.
 *
 * Hiermee vult de scan de huidige situatie (stap "score") in zolang de gebruiker niets anders kiest, en schat hij
 * het label als er geen geregistreerd label is. Grove vuistregels, geen meetgegevens: er is geen openbare bron
 * met isolatie of installaties per woning. Geldt voor Homeplan én Ecoscope (zelfde model); een gemeente kan het
 * overschrijven via `calc.homes` in haar tenant-config (een lijst vervangt de hele lijst).
 *
 * Mogelijke waarden:
 * - isolatie (gevel, vloer, dak): "none" | "limited" | "fair" | "good" | "excellent" (Rc per niveau: `calc.building.rc`)
 * - glas: "single" | "double" | "hrpp" | "triple" (U-waarde: `calc.building.glassU`)
 * - ventilatie: "natural" | "mechanical" | "demand" | "balanced" | "decentral"
 * - verwarming: "boiler" | "hybrid" | "heatPump"
 * - koken: "gas" | "electric" | "induction"
 * - label: "A" … "G"
 */

export type BuildPeriod = {
  /** geldt vanaf dit bouwjaar tot de volgende periode; de lijst loopt op en begint bij 0 */
  from: number;
  /** label zonder geregistreerd label; bepaalt ook het geschatte gasverbruik */
  label: BaseLabel;
  facade: InsulationLevel;
  floor: InsulationLevel;
  /** plat én schuin dak */
  roof: InsulationLevel;
  glassGround: GlassType;
  glassUpper: GlassType;
  ventilation: VentilationType;
  heating: HeatingType;
  cooking: CookingType;
};

export type ModelHome = {
  /** woonlagen, voor grondvlak, gevel en de verdeling van het glas */
  storeys: number;
  /** deel van de gevelomtrek dat aan buitenlucht grenst (de rest grenst aan buren) */
  exposure: number;
  /** correctie op het geschatte gasverbruik */
  gasFactor: number;
  /** eigen vloer en dak; zonder telt dat bouwdeel niet mee en staat het niet op de score-stap */
  hasFloorAndRoof: boolean;
};

/**
 * Typische staat van een woning per bouwperiode. Altijd aan te passen op de score-stap.
 *
 * Bron: RVO Voorbeeldwoningen 2022 bestaande bouw (WoON2018, NTA 8800), situatie "huidig" per bouwjaarklasse,
 * vooral rij- en hoekwoningen. Rc-waarden per periode (Bijlage 1, forfaitair NTA 8800): t/m 1964 ≈ 0,2–0,35;
 * 1965–1974 vloer 0,17 / gevel 0,43 / dak 0,86; 1975–1982 0,52 / 1,3 / 1,3; 1983–1991 1,3 / 1,3–2,0 / 1,3–2,0;
 * 1992–2013 2,5; 2015–2020 3,5 / 4,5 / 6,0; vanaf 2021 3,7 / 4,7 / 6,3. Ons niveau ligt het dichtst bij die Rc
 * (`calc.building.rc`). Glas: het meest voorkomende glastype (de mediaan). Het label is onze eigen schatting.
 * https://www.rvo.nl/sites/default/files/2023-01/verantwoordingsrapportage-voorbeeldwoningen-bestaande-bouw-2022.pdf
 * https://www.rvo.nl/sites/default/files/2023-01/brochure-voorbeeldwoningen-bestaande-bouw-2022.pdf
 */
const periods: BuildPeriod[] = [
  // Vooroorlogs: ongeïsoleerd, maar een groot deel van de hellende daken is na-geïsoleerd en enkel glas is grotendeels dubbel geworden.
  { from: 0, label: "F", facade: "none", floor: "none", roof: "limited", glassGround: "double", glassUpper: "double", ventilation: "natural", heating: "boiler", cooking: "gas" },
  // Wederopbouw en de eerste isolatie-eisen (1965), in de praktijk nog vrijwel ongeïsoleerd.
  { from: 1946, label: "E", facade: "none", floor: "none", roof: "limited", glassGround: "double", glassUpper: "double", ventilation: "natural", heating: "boiler", cooking: "gas" },
  // Modelbouwverordening: gevel en dak Rc 1,3, de vloer nog niet; rijwoningen hebben meestal mechanische afzuiging.
  { from: 1975, label: "D", facade: "limited", floor: "none", roof: "limited", glassGround: "double", glassUpper: "double", ventilation: "mechanical", heating: "boiler", cooking: "gas" },
  // Vanaf 1983 ook de vloer Rc 1,3.
  { from: 1983, label: "D", facade: "limited", floor: "limited", roof: "limited", glassGround: "double", glassUpper: "double", ventilation: "mechanical", heating: "boiler", cooking: "gas" },
  // Bouwbesluit 1992: Rc 2,5 voor vloer, gevel en dak.
  { from: 1992, label: "C", facade: "fair", floor: "fair", roof: "fair", glassGround: "double", glassUpper: "double", ventilation: "mechanical", heating: "boiler", cooking: "gas" },
  // Strengere EPC, nog steeds Rc 2,5, wel HR++ glas.
  { from: 2006, label: "B", facade: "fair", floor: "fair", roof: "fair", glassGround: "hrpp", glassUpper: "hrpp", ventilation: "mechanical", heating: "boiler", cooking: "gas" },
  // Rc 3,5 / 4,5 / 6,0 (vloer / gevel / dak).
  { from: 2015, label: "A", facade: "excellent", floor: "good", roof: "excellent", glassGround: "hrpp", glassUpper: "hrpp", ventilation: "demand", heating: "boiler", cooking: "gas" },
  // Sinds 1 juli 2018 worden woningen zonder gasaansluiting gebouwd (Gaswet).
  { from: 2018, label: "A", facade: "excellent", floor: "good", roof: "excellent", glassGround: "hrpp", glassUpper: "hrpp", ventilation: "demand", heating: "heatPump", cooking: "induction" },
];

/** Modelwoning per woningtype. */
const types: Record<HomeType, ModelHome> = {
  apartment: { storeys: 1, exposure: 0.5, gasFactor: 0.75, hasFloorAndRoof: false },
  terraced: { storeys: 2, exposure: 0.5, gasFactor: 0.9, hasFloorAndRoof: true },
  corner: { storeys: 2, exposure: 0.75, gasFactor: 1, hasFloorAndRoof: true },
  semi: { storeys: 2, exposure: 0.75, gasFactor: 1.05, hasFloorAndRoof: true },
  detached: { storeys: 2, exposure: 1, gasFactor: 1.2, hasFloorAndRoof: true },
};

export const defaultHomes = { periods, types };

export type HomesConfig = typeof defaultHomes;

/** The period a build year falls in: the last one that starts at or before it. */
export function periodFor(homes: HomesConfig, year: number): BuildPeriod {
  return [...homes.periods].reverse().find((p) => year >= p.from) ?? homes.periods[0];
}
