// Monthly import of registered energielabels (EP-Online totaalbestand) into KV, one key per tenant with only the
// panden within that tenant's gemeente. See README "Energielabels".
//
//   pnpm energielabels                     → every tenant, writes to the remote KV namespace
//   pnpm energielabels waddinxveen --local → one tenant, writes to the local KV (`pnpm dev`)
//   … --file v20261101_v4_csv.zip          → use a downloaded totaalbestand (zip or csv) instead of downloading
//   … --dry                                → only write .wrangler/energielabels/<slug>.json
//
// Needs EP_ONLINE_API_KEY (from .env) unless --file is given, and `unzip` on the PATH.
import { spawn, execFileSync } from "node:child_process";
import { createWriteStream, createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { runnerImport } from "vite";

const epOnline = "https://public.ep-online.nl/api/v5";
const gemeentenApi = "https://api.pdok.nl/cbs/wijken-en-buurten-2025/ogc/v1/collections/gemeenten/items";
const bagWfs = "https://service.pdok.nl/lv/bag/wfs/v2_0";
const pageSize = 1000;
/** A gemeente's bbox holds tens of thousands of panden; stop at 200k. */
const maxPages = 200;
const outDir = ".wrangler/energielabels";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const fileIndex = args.indexOf("--file");
const file = fileIndex >= 0 ? args[fileIndex + 1] : null;
const slugs = args.filter((arg, i) => !arg.startsWith("--") && i !== fileIndex + 1);

const load = async (path) => (await runnerImport(path, { configFile: false, logLevel: "error" })).module;
const { municipalities } = await load("../../packages/tenants/src/municipalities/index.ts");
const { collectLabels, footprintPoint, inPolygon } = await load("./app/lib/energielabel-import.ts");
const { labelsKey } = await load("./app/lib/energielabel.ts");

const tenants = municipalities.filter((m) => m.ecoscope && (!slugs.length || slugs.includes(m.slug)));
const unknown = slugs.filter((slug) => !tenants.some((m) => m.slug === slug));
if (unknown.length) throw new Error(`Unknown Ecoscope tenant: ${unknown.join(", ")}`);

async function getJson(url, init) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url.split("?")[0]}`);
  return response.json();
}

/** Every feature of a BAG WFS layer in the bbox, page by page. */
async function wfsFeatures(typeNames, propertyName, [west, south, east, north], extra = {}) {
  const all = [];
  for (let page = 0; ; page++) {
    if (page === maxPages) throw new Error(`${typeNames}: more than ${maxPages} pages`);
    const params = new URLSearchParams({
      service: "WFS",
      version: "2.0.0",
      request: "GetFeature",
      typeNames,
      outputFormat: "application/json",
      propertyName,
      // The bbox CRS URN takes lat/lon order.
      bbox: [south, west, north, east, "urn:ogc:def:crs:EPSG::4326"].join(","),
      count: String(pageSize),
      startIndex: String(page * pageSize),
      ...extra,
    });
    const { features } = await getJson(`${bagWfs}?${params}`);
    if (!features.length) return all;
    all.push(...features);
  }
}

/**
 * Every BAG pand id whose footprint lies in the gemeente (CBS boundary), and the panden of each verblijfsobject in
 * its bbox (pre-2021 labels name only the verblijfsobject).
 */
async function pandenIn(m) {
  const gemeente = await getJson(`${gemeentenApi}?${new URLSearchParams({ f: "json", gemeentecode: `GM${m.gemeentecode}` })}`);
  const boundary = gemeente.features[0]?.geometry;
  if (!boundary) throw new Error(`No CBS gemeente GM${m.gemeentecode} (${m.slug})`);
  const corners = (boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates).flat(2);
  const [west, east] = [Math.min(...corners.map(([x]) => x)), Math.max(...corners.map(([x]) => x))];
  const [south, north] = [Math.min(...corners.map(([, y]) => y)), Math.max(...corners.map(([, y]) => y))];

  const bbox = [west, south, east, north];

  const [panden, vbos] = await Promise.all([
    wfsFeatures("bag:pand", "identificatie,geom", bbox, { srsName: "EPSG:4326" }),
    wfsFeatures("bag:verblijfsobject", "identificatie,pandidentificatie", bbox),
  ]);
  const ids = new Set(
    panden.filter(({ geometry }) => geometry && inPolygon(footprintPoint(geometry), boundary)).map(({ properties }) => properties.identificatie),
  );
  // A verblijfsobject in several panden comes back once per pand.
  const pandenOfVbo = new Map();
  for (const { properties } of vbos) {
    if (!properties.pandidentificatie || !ids.has(properties.pandidentificatie)) continue;
    pandenOfVbo.set(properties.identificatie, [...(pandenOfVbo.get(properties.identificatie) ?? []), properties.pandidentificatie]);
  }
  return { ids, pandenOfVbo };
}

/** The totaalbestand as a local file: `--file`, or downloaded (≈ 240 MB zip) into .wrangler/energielabels/. */
async function totaalbestand() {
  if (file) return file;
  const key = process.env.EP_ONLINE_API_KEY;
  if (!key) throw new Error("EP_ONLINE_API_KEY is not set (apps/ecoscope/.env)");
  const info = await getJson(`${epOnline}/Mutatiebestand/DownloadInfo?fileType=csv`, { headers: { Authorization: key } });
  const path = join(outDir, info.bestandsnaam);
  console.log(`Downloading ${info.bestandsnaam}…`);
  const response = await fetch(info.downloadUrl);
  if (!response.ok || !response.body) throw new Error(`Download failed: ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(path));
  return path;
}

/** Lines of the CSV, unzipped on the fly (1.6 GB unpacked, so never in memory). */
function csvLines(path) {
  if (!path.endsWith(".zip")) return createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  const unzip = spawn("unzip", ["-p", path], { stdio: ["ignore", "pipe", "inherit"] });
  return createInterface({ input: unzip.stdout, crlfDelay: Infinity });
}

await mkdir(outDir, { recursive: true });
const pandIds = new Map();
const pandenOfVbo = new Map();
for (const m of tenants) {
  const found = await pandenIn(m);
  pandIds.set(m.slug, found.ids);
  for (const [vbo, panden] of found.pandenOfVbo) pandenOfVbo.set(vbo, panden);
  console.log(`${m.slug} (GM${m.gemeentecode}): ${found.ids.size} panden, ${found.pandenOfVbo.size} verblijfsobjecten`);
}

const path = await totaalbestand();
console.log(`Reading ${path}…`);
// One pass for every tenant: collect against the union, then split.
const today = new Date().toISOString().slice(0, 10).replaceAll("-", "");
const all = await collectLabels(csvLines(path), new Set([...pandIds.values()].flatMap((ids) => [...ids])), pandenOfVbo, today);

for (const m of tenants) {
  const ids = pandIds.get(m.slug);
  const labels = Object.fromEntries(Object.entries(all).filter(([id]) => ids.has(id)));
  const woningen = Object.values(labels).reduce((sum, { counts }) => sum + Object.values(counts).reduce((a, b) => a + b, 0), 0);
  const out = join(outDir, `${m.slug}.json`);
  await writeFile(out, JSON.stringify(labels));
  console.log(`${m.slug}: ${Object.keys(labels).length} panden, ${woningen} labels → ${out}`);
  if (flag("--dry")) continue;
  execFileSync(
    "pnpm",
    ["exec", "wrangler", "kv", "key", "put", labelsKey(m.slug), "--path", out, "--binding", "ENERGIELABELS", flag("--local") ? "--local" : "--remote"],
    { stdio: "inherit" },
  );
}
