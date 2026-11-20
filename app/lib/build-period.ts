/** A bouwperiode with what homes of that age typically still need. Rough rules of thumb, not advice. */
export type BuildPeriod = { name: string; range: string; summary: string; improvements: string[] };

const periods: (BuildPeriod & { until: number })[] = [
  {
    until: 1944,
    name: "Vooroorlogs",
    range: "tot 1945",
    summary: "Massief gebouwd, vaak zonder spouw en zonder isolatie. Veel winst, maar let op vocht en monumentale details.",
    improvements: ["Dakisolatie", "Vloerisolatie", "Isolerend glas", "Kierdichting", "Binnengevelisolatie"],
  },
  {
    until: 1964,
    name: "Wederopbouw",
    range: "1945–1964",
    summary: "Snel en sober gebouwd. Meestal een lege spouw en enkel glas.",
    improvements: ["Spouwmuurisolatie", "Dakisolatie", "Vloerisolatie", "HR++-glas", "Kierdichting"],
  },
  {
    until: 1974,
    name: "Groeikernen en hoogbouw",
    range: "1965–1974",
    summary: "Veel prefab en grote glasvlakken, nog zonder isolatie-eisen.",
    improvements: ["Spouwmuurisolatie", "Dakisolatie", "Vloerisolatie", "HR++-glas"],
  },
  {
    until: 1987,
    name: "Eerste isolatie-eisen",
    range: "1975–1987",
    summary: "Na de oliecrisis kwam er wat isolatie in, maar dun naar de maatstaven van nu.",
    improvements: ["Spouwmuur na-isoleren", "Dakisolatie", "Vloerisolatie", "HR++-glas"],
  },
  {
    until: 2000,
    name: "Strengere normen",
    range: "1988–2000",
    summary: "Redelijk geïsoleerd en vaak dubbel glas. Er is nog flink wat te winnen.",
    improvements: ["Extra dakisolatie", "Vloerisolatie", "HR++-glas", "Kierdichting"],
  },
  {
    until: 2014,
    name: "Goed geïsoleerd",
    range: "2001–2014",
    summary: "Goede schil en HR-glas. Klaar voor een (hybride) warmtepomp.",
    improvements: ["Warmtepomp", "Zonnepanelen", "Ventilatie met warmteterugwinning"],
  },
  {
    until: Infinity,
    name: "Bijna energieneutraal",
    range: "vanaf 2015",
    summary: "Zeer goed geïsoleerd, vaak al met warmtepomp of zonnepanelen.",
    improvements: ["Zonnepanelen uitbreiden", "Thuisbatterij", "Slim laden"],
  },
];

export function buildPeriodFor(year: number): BuildPeriod {
  const { until: _, ...period } = periods.find((p) => year <= p.until)!;
  return period;
}
