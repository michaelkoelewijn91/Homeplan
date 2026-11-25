import type { InsulationLevel } from "~/forms/building";
import type { FormError, HomeType, Orientation, StepId } from "~/forms/home-plan";
import type { BuildPeriodId } from "~/lib/build-period";
import type { RoofType } from "~/lib/address-lookup";

/**
 * Dutch UI text: the source dictionary. `en.ts` must have exactly the same shape (checked by `tsc`).
 * Functions take values that are already formatted (amounts, years) and return the sentence.
 */
export const nl = {
  common: {
    back: "Terug",
    next: "Verder",
    nextTo: (step: string) => `Verder naar ${step.toLowerCase()}`,
    restart: "Opnieuw beginnen",
    stepOf: (step: number, total: number) => `Stap ${step} van ${total}`,
    progress: "Voortgang",
    steps: "Stappen",
    edit: "Aanpassen",
    cancel: "Annuleren",
    confirm: "Wijzig",
    done: "Klaar",
    perYear: "per jaar",
    perMonth: (amount: string) => `${amount} per maand`,
    years: (value: string) => `${value} jaar`,
    poweredBy: "Mogelijk gemaakt door Homeplan",
    language: "Taal",
    languageName: { nl: "Nederlands", en: "English" },
  },

  errorPage: {
    title: "Oeps!",
    unexpected: "Er ging iets onverwachts mis.",
    notFound: "Deze pagina bestaat niet.",
    error: "Fout",
  },

  errors: {
    postcodeRequired: "Vul je postcode in",
    postcodeInvalid: "Vul een geldige postcode in, bijv. 1234 AB",
    houseNumberRequired: "Vul je huisnummer in",
    digitsOnly: "Alleen cijfers",
    additionTooLong: "Maximaal 6 tekens",
    lettersAndDigitsOnly: "Alleen letters en cijfers",
    yearInFuture: "Bouwjaar ligt in de toekomst",
    wozRequired: "Vul de WOZ-waarde in",
    wozMin: "Minimaal € 50.000",
    wozMax: "Maximaal € 5.000.000",
    electricityPriceRequired: "Vul je stroomtarief in",
    electricityPriceMin: "Minimaal € 0,05 per kWh",
    electricityPriceMax: "Maximaal € 1,50 per kWh",
    gasPriceRequired: "Vul je gastarief in",
    gasPriceMin: "Minimaal € 0,20 per m³",
    gasPriceMax: "Maximaal € 4,00 per m³",
  } satisfies Record<FormError, string>,

  steps: {
    address: "Adres",
    confirm: "Woning",
    household: "Huishouden",
    score: "Woningscore",
    package: "Verbeterpakket",
    actions: "Vervolgstappen",
  } satisfies Record<StepId, string>,

  homeTypes: {
    apartment: { label: "Appartement", sub: "Flat of bovenwoning", noun: "appartement" },
    terraced: { label: "Tussenwoning", sub: "Tussen twee woningen", noun: "tussenwoning" },
    corner: { label: "Hoekwoning", sub: "Aan het eind van een rij", noun: "hoekwoning" },
    semi: { label: "Twee-onder-een-kap", sub: "Eén gedeelde muur", noun: "twee-onder-een-kapwoning" },
    detached: { label: "Vrijstaand", sub: "Geen gedeelde muren", noun: "vrijstaande woning" },
  } satisfies Record<HomeType, { label: string; sub: string; noun: string }>,

  orientations: {
    south: { label: "Zuid", sub: "Hoogste opbrengst" },
    eastwest: { label: "Oost-west", sub: "Verdeeld over de dag" },
    flat: { label: "Plat dak", sub: "Panelen op frames" },
    north: { label: "Noord", sub: "Lagere opbrengst" },
  } satisfies Record<Orientation, { label: string; sub: string }>,

  batteries: {
    5: "Voor de meeste avonden",
    10: "Avond en nacht",
    15: "Grote woningen en EV’s",
  },

  heatPumps: {
    hybrid: { label: "Hybride warmtepomp", sub: (gasShare: string) => `Werkt samen met je cv-ketel en bespaart zo’n ${gasShare} gas` },
    full: { label: "Volledig elektrisch", sub: () => "Vervangt gas helemaal — geen gasaansluiting meer" },
  },

  roofTypes: {
    slanted: "Schuin dak",
    flat: "Plat dak",
    "multiple flat": "Plat dak op meerdere hoogtes",
  } satisfies Record<RoofType, string>,

  building: {
    insulation: {
      none: "Geen isolatie",
      limited: "Beperkte isolatie",
      fair: "Redelijke isolatie",
      good: "Goede isolatie",
      excellent: "Zeer goede isolatie",
      absent: "Niet aanwezig",
    } satisfies Record<InsulationLevel | "absent", string>,
    glass: { single: "Enkel glas", double: "Dubbel glas", hrpp: "HR++ glas", triple: "Triple glas" },
    heating: { boiler: "Cv-ketel op gas", hybrid: "Hybride warmtepomp", heatPump: "Volledige warmtepomp" },
    ventilation: {
      natural: "Natuurlijke ventilatie",
      mechanical: "Mechanische afzuiging",
      demand: "Vraaggestuurd (CO₂)",
      balanced: "Balansventilatie met wtw",
      decentral: "Decentrale balansventilatie",
    },
    cooking: { gas: "Koken op gas", electric: "Elektrisch of keramisch", induction: "Inductie" },
    showerRecovery: { no: "Geen douche-wtw", yes: "Douche-wtw aanwezig" },
  },

  measures: {
    facade: { name: "Gevelisolatie", sub: "Spouw vullen of gevel isoleren" },
    floor: { name: "Vloerisolatie", sub: "Isolatie onder de begane grond" },
    flatRoof: { name: "Plat dak isoleren", sub: "Isolatie op de dakbedekking" },
    pitchedRoof: { name: "Schuin dak isoleren", sub: "Isolatie aan de binnenkant" },
    glazing: { name: "HR++ glas", sub: "Enkel en dubbel glas vervangen" },
    airSealing: { name: "Kieren dichten", sub: "Minder tocht langs ramen, deuren en naden" },
    ventilation: { name: "Vraaggestuurde ventilatie", sub: "Ventileert op basis van CO₂" },
    showerRecovery: { name: "Douche-wtw", sub: "Hergebruikt warmte van douchewater" },
    solarBoiler: { name: "Zonneboiler", sub: "Verwarmt je tapwater met de zon" },
    induction: { name: "Inductie koken", sub: "Koken zonder gas" },
    hp: { name: "Warmtepomp", sub: "Hybride of volledig elektrisch" },
    lowTemp: { name: "Lage-temperatuurverwarming", sub: "Grotere radiatoren of vloerverwarming" },
    solar: { name: "Zonnepanelen", sub: "Wek je eigen stroom op" },
    battery: { name: "Thuisbatterij", sub: "Bewaar zonnestroom voor later" },
    ev: { name: "Laadpaal", sub: "Laad je elektrische auto thuis" },
  },

  /** Name of the heat pump measure once its type is known. */
  heatPumpNames: { hybrid: "Hybride warmtepomp", full: "Volledig elektrische warmtepomp" },

  measureVariants: {
    facade: {
      cavity: { name: "Spouwmuurisolatie", sub: "De spouw van buitenaf vullen" },
      inside: { name: "Gevelisolatie binnenzijde", sub: "Een geïsoleerde voorzetwand" },
      outside: { name: "Gevelisolatie buitenzijde", sub: "Isolatie met nieuwe afwerking, vaak met vergunning" },
    },
    floor: {
      underside: { name: "Vloerisolatie", sub: "Isolatie onder de begane grond" },
      crawlspace: { name: "Bodemisolatie kruipruimte", sub: "Isolatie op de bodem, voor een lage kruipruimte" },
    },
    flatRoof: {
      onTop: { name: "Plat dak isoleren", sub: "Isolatie op de dakbedekking" },
      inside: { name: "Plat dak isoleren binnenzijde", sub: "Alleen als het van buitenaf niet kan: kans op vocht" },
    },
    pitchedRoof: {
      inside: { name: "Schuin dak isoleren", sub: "Isolatie aan de binnenkant" },
      outside: { name: "Schuin dak isoleren buitenzijde", sub: "Handig als de dakpannen toch vervangen worden" },
      atticFloor: { name: "Zoldervloer isoleren", sub: "Alleen voor een onverwarmde zolder" },
    },
    glazing: {
      hrpp: { name: "HR++ glas", sub: "In je bestaande kozijnen" },
      triple: { name: "Triple glas", sub: "Als je kozijnen het gewicht aankunnen" },
      hrppFrames: { name: "Nieuwe kozijnen met HR++", sub: "Kozijnen en glas samen vervangen" },
      tripleFrames: { name: "Nieuwe kozijnen met triple glas", sub: "De beste isolatie voor je ramen" },
    },
    ventilation: {
      demand: { name: "Vraaggestuurde ventilatie", sub: "Ventileert op basis van CO₂" },
      balanced: { name: "Balansventilatie met wtw", sub: "Centraal systeem met kanalen door de woning" },
      decentral: { name: "Decentrale balansventilatie", sub: "Wtw-units per ruimte, zonder kanalen" },
    },
  },

  /** Short facts behind a measure in the package list, joined with " · ". */
  measureDetail: {
    area: (m2: string) => `ca. ${m2} m²`,
    panels: (count: number) => `${count} panelen`,
    kwhPerYear: (kwh: string) => `${kwh} kWh/jaar`,
    batteryCapacity: (kwh: number) => `${kwh} kWh capaciteit`,
    hp: { hybrid: "Hybride", full: "Volledig elektrisch" },
    evHome: (share: number, km: string) => `${share}% van ${km} km thuis geladen`,
    isde: (amount: string) => `${amount} ISDE`,
    local: (amount: string) => `${amount} gemeentelijke subsidie`,
  },

  buildPeriods: {
    prewar: {
      name: "Vooroorlogs",
      range: "tot 1945",
      summary: "Massief gebouwd, vaak zonder spouw en zonder isolatie. Veel winst, maar let op vocht en monumentale details.",
      improvements: ["Dakisolatie", "Vloerisolatie", "Isolerend glas", "Kierdichting", "Binnengevelisolatie"],
    },
    reconstruction: {
      name: "Wederopbouw",
      range: "1945–1964",
      summary: "Snel en sober gebouwd. Meestal een lege spouw en enkel glas.",
      improvements: ["Spouwmuurisolatie", "Dakisolatie", "Vloerisolatie", "HR++-glas", "Kierdichting"],
    },
    growth: {
      name: "Groeikernen en hoogbouw",
      range: "1965–1974",
      summary: "Veel prefab en grote glasvlakken, nog zonder isolatie-eisen.",
      improvements: ["Spouwmuurisolatie", "Dakisolatie", "Vloerisolatie", "HR++-glas"],
    },
    firstRules: {
      name: "Eerste isolatie-eisen",
      range: "1975–1987",
      summary: "Na de oliecrisis kwam er wat isolatie in, maar dun naar de maatstaven van nu.",
      improvements: ["Spouwmuur na-isoleren", "Dakisolatie", "Vloerisolatie", "HR++-glas"],
    },
    stricter: {
      name: "Strengere normen",
      range: "1988–2000",
      summary: "Redelijk geïsoleerd en vaak dubbel glas. Er is nog flink wat te winnen.",
      improvements: ["Extra dakisolatie", "Vloerisolatie", "HR++-glas", "Kierdichting"],
    },
    wellInsulated: {
      name: "Goed geïsoleerd",
      range: "2001–2014",
      summary: "Goede schil en HR-glas. Klaar voor een (hybride) warmtepomp.",
      improvements: ["Warmtepomp", "Zonnepanelen", "Ventilatie met warmteterugwinning"],
    },
    nearlyZero: {
      name: "Bijna energieneutraal",
      range: "vanaf 2015",
      summary: "Zeer goed geïsoleerd, vaak al met warmtepomp of zonnepanelen.",
      improvements: ["Zonnepanelen uitbreiden", "Thuisbatterij", "Slim laden"],
    },
  } satisfies Record<BuildPeriodId, { name: string; range: string; summary: string; improvements: string[] }>,

  house: {
    residents: (count: number) => `${count} ${count === 1 ? "bewoner" : "bewoners"}`,
    current: "Zo staat je woning ervoor",
    improved: "Na je verbeteringen",
    plan: "Jouw plan",
    dragToRotate: "Sleep om te draaien",
  },

  energyLabel: {
    title: "Energielabel",
    estimated: "Geschat energielabel",
    badge: (label: string) => `Energielabel ${label}`,
    option: (label: string) => `Label ${label}`,
    unknown: "Weet ik niet",
  },

  address: {
    eyebrow: "Gratis woningscan",
    title: "Ontdek wat jouw woning nodig heeft.",
    intro:
      "Vul je adres in. Wij zoeken je woning op en laten in een paar minuten zien wat je kunt verbeteren, wat het kost en wat het oplevert.",
    question: "Waar woon je?",
    postcode: "Postcode",
    houseNumber: "Huisnummer",
    addition: "Toevoeging",
    search: "Zoek mijn woning",
    consent: {
      before: "Als je je woning opzoekt, ga je akkoord met onze ",
      terms: "gebruiksvoorwaarden",
      middle: ". Hoe we met je gegevens omgaan, lees je in de ",
      privacy: "privacyverklaring",
      after: ".",
    },
    searching: "Zoeken…",
    unavailable:
      "Automatisch ophalen van woninggegevens is hier niet beschikbaar. Ga verder en vul de woninggegevens in de volgende stap handmatig in.",
    filled: {
      type: (noun: string) => `woningtype (${noun})`,
      year: (year: number) => `bouwjaar ${year}`,
      area: (m2: number) => `${m2} m² woonoppervlak`,
      woz: (amount: string, date: string | null) => `WOZ-waarde ${amount}${date ? ` (peildatum ${date})` : ""}`,
      label: (label: string) => `energielabel ${label}`,
      roof: "je dak voor zonnepanelen (zie de stap Zonnepanelen)",
    },
    sources: { kadaster: "het Kadaster", woz: "het WOZ-loket", epOnline: "EP-Online", bag3d: "de 3DBAG" },
    foundIn: (sources: string) => ` gevonden in ${sources}. `,
    filledIn: (fields: string) => `We hebben ${fields} ingevuld. Klopt iets niet? Pas het in de volgende stap aan.`,
    nothingFilled: "We konden geen woninggegevens ophalen. Vul ze in de volgende stap handmatig in.",
    notFound: "We vinden dit adres niet in het Kadaster.",
    notFoundAdditions: (additions: string) =>
      `Op dit huisnummer bestaan toevoegingen zoals ${additions}. Controleer je toevoeging, of ga verder en vul de woninggegevens in de volgende stap handmatig in.`,
    notFoundNoAdditions:
      "We konden je woninggegevens niet ophalen. Controleer je postcode en huisnummer, of ga verder en vul de gegevens in de volgende stap handmatig in.",
    notResidential: (address: string) =>
      `${address} is volgens het Kadaster geen woning, dus we konden geen woninggegevens ophalen. Controleer je adres of ga verder en vul de gegevens in de volgende stap handmatig in.`,
    error:
      "We konden je woninggegevens niet ophalen. Probeer het later opnieuw, of ga verder en vul de gegevens in de volgende stap handmatig in.",
  },

  confirm: {
    eyebrow: "Jouw woning",
    titleFound: "Is dit je woning?",
    titleManual: "Vertel iets over je woning.",
    introFound: "Dit vonden we in openbare bronnen. Op basis hiervan schatten we hoe je woning er nu voor staat.",
    introManual:
      "We konden je woning niet automatisch ophalen. Kies wat het dichtst in de buurt komt, je kunt alles later aanpassen.",
    address: "Adres",
    type: "Type woning",
    year: "Bouwjaar",
    area: "Woonoppervlak",
    woz: "WOZ-waarde",
    validUntil: (date: string) => `geldig tot ${date}`,
    hide: "Gegevens verbergen",
    change: "Nee, ik wil iets aanpassen",
    typeQuestion: "Wat voor woning heb je?",
    /** "We gaan uit van label <strong>C</strong>, gebruikelijk voor woningen uit 1985." */
    assumedLabel: { before: "We gaan uit van label ", after: (year: number) => `, gebruikelijk voor woningen uit ${year}.` },
  },

  buildPeriod: {
    title: "Bouwperiode",
    improvements: "Typische verbeterpunten:",
  },

  roof: {
    section: "Over je dak",
    floors: "Bouwlagen (schatting)",
    roofType: "Daktype",
    roofTypePitch: (degrees: number) => `Daktype · helling tot ${degrees}°`,
    solarTitle: "Zon-op-dak indicatie",
    suitable: "Geschikt dak",
    orientation: "Oriëntatie",
    roomFor: "Ruimte voor",
    panels: (count: number) => `± ${count} panelen`,
    yield: "Opbrengst",
    source: "Ruwe schatting uit het 3D-dakmodel (3DBAG), zonder schaduw, dakramen of schoorstenen.",
    unsuitable: "Je dak ligt vooral op het noorden of is te steil. Zonnepanelen leveren hier minder op.",
  },

  household: {
    eyebrow: "Jouw huishouden",
    title: "Wie woont er?",
    intro:
      "Het aantal bewoners bepaalt een groot deel van je stroom en warm water. Heb je je jaarafrekening bij de hand? Dan kun je ook je echte verbruik invullen.",
    persons: "Aantal bewoners",
    fewerPersons: "Minder bewoners",
    morePersons: "Meer bewoners",
    electricity: "Stroom per jaar",
    gas: "Gas per jaar",
    atYourRate: (amount: string) => `≈ ${amount} per jaar tegen jouw tarief`,
    reset: "Terug naar onze schatting",
    rates: "Je energietarieven",
    electricityRate: "Stroom, per kWh",
    gasRate: "Gas, per m³",
    ratesHint: "Inclusief belastingen. Vooraf ingevuld met gangbare variabele tarieven voor 2026.",
    own: "Jouw waarde",
    estimated: "Geschat",
  },

  score: {
    eyebrow: "Woningscore",
    title: "Zo staat je woning ervoor.",
    intro:
      "Dit zijn onze inschattingen op basis van bouwjaar, type en label. Is er al iets verbeterd? Klik op een onderdeel om het aan te passen.",
    current: "Huidige situatie",
    energyCost: "Energiekosten",
    gas: "Gas",
    electricity: "Stroom",
    production: "Opwek",
    co2: "CO₂",
    insulation: "Isolatie",
    installations: "Installaties",
    generation: "Energie opwekken",
    solar: "Zonnepanelen",
    panelsCount: (count: number) => (count === 0 ? "Geen zonnepanelen" : count === 1 ? "1 paneel" : `${count} panelen`),
    privacy: "Deze inschatting wordt alleen gebruikt voor jouw advies, niet voor je WOZ-waarde.",
    thickness: "Dikte",
    uValue: "U-waarde",
    rcValue: "Isolatiewaarde",
    surface: "Oppervlak",
    question: "Wat klopt voor jouw woning?",
    assumption: "Onze aanname",
    panelsIntro: "Heb je al zonnepanelen? Dan rekenen we die mee in je huidige situatie.",
    panelsOnRoof: "Aantal panelen op je dak",
    fewerPanels: "Minder panelen",
    morePanels: "Meer panelen",
    status: {
      poor: "Hier valt veel te winnen",
      fair: "Kan nog beter",
      good: "In goede staat",
      none: "Niet van toepassing",
    },
    parts: {
      facade: "Gevel",
      glassGround: "Glas begane grond",
      glassUpper: "Glas verdieping",
      floor: "Vloer",
      pitchedRoof: "Schuin dak",
      flatRoof: "Plat dak",
      heating: "Verwarming",
      ventilation: "Ventilatie",
      cooking: "Koken",
      showerRecovery: "Warmte uit douchewater",
    },
    notes: {
      insulation:
        "Ingeschat op basis van bouwjaar en energielabel. Hoe hoger de Rc-waarde, hoe beter dit deel de warmte binnenhoudt. De dikte is een indicatie en hangt af van het materiaal.",
      glass: "Ingeschat op basis van het bouwjaar. Hoe lager de U-waarde, hoe minder warmte via het glas verdwijnt.",
      heating: "Je verwarming bepaalt voor een groot deel hoeveel gas je gebruikt.",
      ventilation: "Goede ventilatie houdt de lucht gezond. Slimme systemen verliezen daarbij minder warmte.",
      cooking: "Elektrisch koken is nodig om helemaal van het gas af te kunnen.",
      showerRecovery: "Een douche-wtw warmt koud water voor met het warme afvoerwater.",
    },
  },

  package: {
    eyebrow: "Jouw verbeterpakket",
    choose: "Kies een pakket",
    bestFit: "Past het best bij je woning",
    required: "Zeker doen",
    optional: "Optioneel",
    nothingLeft: "Je woning voldoet al aan dit pakket. Kies een ander pakket of bekijk de vervolgstappen.",
    costs: "Indicatie van de kosten",
    subtotal: "Subtotaal",
    isde: "Af: indicatie ISDE-subsidie",
    localSubsidy: "Af: gemeentelijke subsidie",
    total: "Totaal",
    disclaimer:
      "Indicatieve schatting op basis van gemiddelde prijzen en tarieven voor 2026. Werkelijke kosten en besparing hangen af van je woning en de offertes van vakmensen.",
    configure: "Instellen",
    savingsPerYear: (amount: string) => `${amount} per jaar`,
    blocked: {
      battery: "Kies eerst zonnepanelen",
      lowTemp: "Kies eerst een warmtepomp",
      solarBoiler: "Levert weinig op naast een volledige warmtepomp",
    },
    comparison: {
      title: "Zo scoort je woning na dit pakket",
      perYear: "Per jaar",
      now: "Nu",
      later: "Straks",
      label: "Geschat label",
      energyCost: "Energiekosten",
      gas: "Gas",
      electricity: "Stroom",
      production: "Opwek",
      co2: "CO₂",
      ep2: "Energiegebruik (NTA 8800)",
      ep2Hint: (registered: boolean) =>
        `Het energielabel volgt uit het primair fossiel energiegebruik per m² per jaar, berekend volgens NTA 8800. ${registered ? "We starten bij de waarde van je geregistreerde label" : "We starten bij een gemiddelde waarde voor je label"} en rekenen het effect van het pakket door. Het label na het pakket is een indicatie, geen officieel label.`,
      payback: "Terugverdientijd",
      includesCar: "Energiekosten zijn inclusief het laden van je auto.",
    },
  },

  settings: {
    chooseVariant: "Kies een uitvoering",
    roofSide: "Op welke kant ligt je dak?",
    panels: "Aantal panelen",
    fewerPanels: "Minder panelen",
    morePanels: "Meer panelen",
    panelsHint: (wp: string, kwp: string, roofMax: number | null) =>
      `Panelen van ${wp} Wp · ${kwp} kWp totaal${roofMax ? ` · maximaal ${roofMax} op je dak` : ""}`,
    yieldPerYear: "Opwek per jaar",
    coverage: "Dekt van je verbruik",
    netMetering:
      "De salderingsregeling stopt op 1 januari 2027. Daarna levert teruggeleverde stroom veel minder op, en gaat een batterij zich beter terugverdienen.",
    capacity: "Kies een capaciteit",
    selfUse: "Deel van je zonnestroom dat je zelf gebruikt",
    withoutBattery: "Zonder batterij",
    withBattery: "Met batterij",
    beforeSubsidy: (amount: string) => `≈ ${amount} vóór subsidie`,
    heatPumpQuestion: "Welke warmtepomp past bij jou?",
    heatPumpWarning: (label: string) =>
      `Met label ${label} na dit pakket kan een volledig elektrische warmtepomp het op koude dagen zwaar krijgen. Eerst verder isoleren, of beginnen met een hybride, is meestal de slimste volgorde.`,
    km: "Kilometers per jaar",
    homeCharged: "Thuis geladen",
    smartCharging: "Slim laden",
    smartChargingHint: "Laadt automatisch als de zon schijnt of de stroomprijs laag is.",
    carUsage: "Verbruik auto",
    charger: "Laadpaal",
  },

  actions: {
    eyebrow: "Vervolgstappen",
    title: "Wat wil je nu doen?",
    intro: (packageName: string, savings: string, investment: string) =>
      `Met het pakket “${packageName}” bespaar je ongeveer ${savings} per jaar, bij een netto investering van ${investment}.`,
    savings: "Besparing per jaar",
    investment: "Investering",
    payback: "Terugverdientijd",
    save: "Bewaar je resultaat",
    saveText: "Druk je plan af of sla het op als PDF om het rustig terug te lezen.",
    print: "Afdrukken of PDF",
    finance: "Financieren",
    financeText: "Via het Nationaal Warmtefonds kun je een lening aanvragen voor het verduurzamen van je woning.",
    financeLink: "Naar het Warmtefonds",
    tipsTitle: "Vandaag al besparen",
    tips: [
      "Zet de verwarming een graad lager; dat scheelt al snel enkele procenten gas.",
      "Dicht kieren bij deuren en ramen met tochtstrips.",
      "Plaats radiatorfolie achter radiatoren aan een buitenmuur.",
      "Douche een paar minuten korter met een waterbesparende douchekop.",
      "Laat je cv-installatie waterzijdig inregelen.",
    ],
    disclaimer: "Indicatieve schatting, geen offerte. Controleer subsidievoorwaarden altijd bij de aanbieder.",
    schemes: "Regelingen in jouw gemeente",
    loan: "Lening",
    notInPackage: "Niet in dit pakket",
  },

  liveEstimate: {
    title: "Live schatting",
    live: "Rekent direct mee",
    savings: "Besparing per jaar",
    costNow: "Energiekosten nu",
    costAfter: "Na verduurzaming",
    netInvestment: "Netto investering",
    payback: "Terugverdientijd",
    co2: "Minder CO₂",
    gasLeft: "Resterend gas",
    inPlan: "In je plan",
    nothingChosen: "Nog niets gekozen",
    currentTitle: "Jouw woning nu",
    currentLabel: "Huidige situatie",
    energyCost: "Energiekosten per jaar",
    gas: "Gas per jaar",
    electricity: "Stroom per jaar",
    production: "Opwek",
    co2Emission: "CO₂-uitstoot",
  },
};

export type Messages = typeof nl;
