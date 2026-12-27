import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");

const BOUNDS = {
  minLat: 35.75,
  maxLat: 36.12,
  minLon: 14.15,
  maxLon: 14.60,
};

const COMPASS_DEGREES = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

const VALID_ISLANDS = new Set(["Malta", "Gozo", "Comino"]);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function assertInMaltaBounds(lat, lon, label) {
  assert.equal(typeof lat, "number", `${label}: lat must be a number`);
  assert.equal(typeof lon, "number", `${label}: lon must be a number`);
  assert.ok(Number.isFinite(lat) && Number.isFinite(lon), `${label}: coordinates must be finite`);
  assert.ok(
    lat >= BOUNDS.minLat && lat <= BOUNDS.maxLat,
    `${label}: lat ${lat} outside [${BOUNDS.minLat}..${BOUNDS.maxLat}]`,
  );
  assert.ok(
    lon >= BOUNDS.minLon && lon <= BOUNDS.maxLon,
    `${label}: lon ${lon} outside [${BOUNDS.minLon}..${BOUNDS.maxLon}]`,
  );
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      // ignore CR
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function readJson(relPath) {
  const full = path.join(ROOT, relPath);
  const raw = fs.readFileSync(full, "utf8");
  assert.ok(!/[\u2013\u2014]/.test(raw), `${relPath}: contains forbidden em/en dash`);
  return JSON.parse(raw);
}

// 1. Validate beaches.geojson (RFC 7946)
const beachesGeo = readJson("data/beaches.geojson");
assert.equal(beachesGeo.type, "FeatureCollection", "beaches.geojson must be a FeatureCollection");
assert.ok(Array.isArray(beachesGeo.features), "beaches.geojson features must be an array");
assert.equal(beachesGeo.features.length, 35, "beaches.geojson must contain all 35 beaches");

assert.ok(Array.isArray(beachesGeo.bbox) && beachesGeo.bbox.length === 4, "beaches.geojson must include RFC 7946 bbox");
const [minLonBbox, minLatBbox, maxLonBbox, maxLatBbox] = beachesGeo.bbox;
assertInMaltaBounds(minLatBbox, minLonBbox, "beaches.geojson bbox min");
assertInMaltaBounds(maxLatBbox, maxLonBbox, "beaches.geojson bbox max");

const geoById = new Map();
for (const feature of beachesGeo.features) {
  assert.equal(feature.type, "Feature", "each GeoJSON item must have type Feature");
  assert.equal(feature.geometry?.type, "Point", `${feature.id}: geometry.type must be Point`);
  assert.ok(
    Array.isArray(feature.geometry.coordinates) && feature.geometry.coordinates.length === 2,
    `${feature.id}: coordinates must be [lon, lat]`,
  );
  const [lon, lat] = feature.geometry.coordinates;
  const props = feature.properties;
  assert.ok(props && typeof props === "object", "feature must have properties");
  assert.ok(typeof props.id === "string" && props.id.trim().length > 0, "beach id must be non-empty");
  assert.ok(typeof props.name === "string" && props.name.trim().length > 0, `${props.id}: name must be non-empty`);
  assert.ok(typeof props.locality === "string" && props.locality.trim().length > 0, `${props.id}: locality must be non-empty`);
  assert.ok(VALID_ISLANDS.has(props.island), `${props.id}: invalid island ${props.island}`);
  assert.ok(props.facing in COMPASS_DEGREES, `${props.id}: invalid facing ${props.facing}`);
  assert.equal(props.facingDegrees, COMPASS_DEGREES[props.facing], `${props.id}: facingDegrees mismatch`);
  assert.ok(props.shelteredFrom in COMPASS_DEGREES, `${props.id}: invalid shelteredFrom ${props.shelteredFrom}`);
  assert.equal(
    (COMPASS_DEGREES[props.facing] + 180) % 360,
    COMPASS_DEGREES[props.shelteredFrom],
    `${props.id}: shelteredFrom must be opposite of facing`,
  );
  assert.equal(props.url, "https://www.maltakings.com/pulse", `${props.id}: url must point to maltakings pulse`);
  assertInMaltaBounds(lat, lon, `beaches.geojson:${props.id}`);
  assert.ok(!geoById.has(props.id), `duplicate beach id in beaches.geojson: ${props.id}`);
  geoById.set(props.id, { lat, lon, props });
}

// 2. Validate beaches.json parity
const beachesJson = readJson("data/beaches.json");
assert.ok(Array.isArray(beachesJson.beaches), "beaches.json must contain beaches array");
assert.equal(beachesJson.beaches.length, beachesGeo.features.length, "beaches.json count must match beaches.geojson");
for (const b of beachesJson.beaches) {
  const geo = geoById.get(b.id);
  assert.ok(geo, `beaches.json id missing from beaches.geojson: ${b.id}`);
  assert.equal(b.name, geo.props.name, `${b.id}: name parity mismatch`);
  assert.equal(b.lat, geo.lat, `${b.id}: lat parity mismatch`);
  assert.equal(b.lon, geo.lon, `${b.id}: lon parity mismatch`);
  assert.equal(b.facing, geo.props.facing, `${b.id}: facing parity mismatch`);
  assert.equal(b.shelteredFrom, geo.props.shelteredFrom, `${b.id}: shelteredFrom parity mismatch`);
  assertInMaltaBounds(b.lat, b.lon, `beaches.json:${b.id}`);
}

// 3. Validate beaches.csv parity
const csvRaw = fs.readFileSync(path.join(DATA_DIR, "beaches.csv"), "utf8");
assert.ok(!/[\u2013\u2014]/.test(csvRaw), "data/beaches.csv: contains forbidden em/en dash");
const csvRows = parseCsv(csvRaw.trimEnd());
assert.ok(csvRows.length >= 2, "beaches.csv must contain header and data rows");
const csvHeader = csvRows[0];
const dataRows = csvRows.slice(1);
assert.equal(dataRows.length, beachesGeo.features.length, "beaches.csv row count must equal 35");

const colIdx = Object.fromEntries(csvHeader.map((col, idx) => [col, idx]));
for (const requiredCol of ["id", "name", "locality", "island", "kind", "blue_flag", "facing", "sheltered_from", "lat", "lon", "url"]) {
  assert.ok(requiredCol in colIdx, `beaches.csv missing required column: ${requiredCol}`);
}

for (const row of dataRows) {
  assert.equal(row.length, csvHeader.length, `beaches.csv column count mismatch on row ${row[0]}`);
  const id = row[colIdx.id];
  const name = row[colIdx.name];
  const lat = Number(row[colIdx.lat]);
  const lon = Number(row[colIdx.lon]);
  assert.ok(name.trim().length > 0, `beaches.csv empty name for ${id}`);
  const geo = geoById.get(id);
  assert.ok(geo, `beaches.csv id missing from beaches.geojson: ${id}`);
  assert.equal(name, geo.props.name, `beaches.csv name mismatch for ${id}`);
  assert.equal(lat, geo.lat, `beaches.csv lat mismatch for ${id}`);
  assert.equal(lon, geo.lon, `beaches.csv lon mismatch for ${id}`);
  assertInMaltaBounds(lat, lon, `beaches.csv:${id}`);
}

// 4. Validate transit-hubs.json
const transitHubs = readJson("data/transit-hubs.json");
assert.ok(Array.isArray(transitHubs.hubs), "transit-hubs.json must contain hubs array");
assert.equal(transitHubs.hubs.length, 14, "transit-hubs.json must contain all 14 Malta & Gozo hubs");

const hubIds = new Set();
for (const hub of transitHubs.hubs) {
  assert.ok(typeof hub.id === "string" && hub.id.trim().length > 0, "hub id must be non-empty");
  assert.ok(typeof hub.name === "string" && hub.name.trim().length > 0, `${hub.id}: hub name must be non-empty`);
  assert.ok(hub.island === "Malta" || hub.island === "Gozo", `${hub.id}: invalid island ${hub.island}`);
  assert.ok(typeof hub.stopRef === "string" && hub.stopRef.trim().length > 0, `${hub.id}: stopRef must be non-empty`);
  assertInMaltaBounds(hub.lat, hub.lon, `transit-hubs.json:${hub.id}`);
  assert.ok(!hubIds.has(hub.id), `duplicate hub id: ${hub.id}`);
  hubIds.add(hub.id);
}

assert.ok(Array.isArray(transitHubs.directLinks) && transitHubs.directLinks.length > 0, "directLinks must be non-empty");
for (const link of transitHubs.directLinks) {
  assert.ok(hubIds.has(link.fromHubId), `directLink invalid fromHubId: ${link.fromHubId}`);
  assert.ok(hubIds.has(link.toHubId), `directLink invalid toHubId: ${link.toHubId}`);
  assert.ok(link.minMinutes > 0 && link.maxMinutes >= link.minMinutes, `directLink invalid minutes: ${link.routeCode}`);
}

// 5. Validate ferry-routes.json
const ferries = readJson("data/ferry-routes.json");
assert.equal(ferries.timezone, "Europe/Malta", "ferry-routes.json timezone must be Europe/Malta");
assert.ok(Array.isArray(ferries.services) && ferries.services.length === 3, "ferry-routes.json must contain 3 ferry service groups");

let routeCount = 0;
for (const svc of ferries.services) {
  assert.ok(typeof svc.id === "string" && svc.id.trim().length > 0, "service id must be non-empty");
  assert.ok(Array.isArray(svc.routes) && svc.routes.length >= 2, `${svc.id}: must have directional routes`);
  for (const route of svc.routes) {
    routeCount += 1;
    assert.ok(typeof route.id === "string" && route.id.trim().length > 0, "route id must be non-empty");
    assert.ok(route.crossingMinutes > 0, `${route.id}: crossingMinutes must be > 0`);
    assert.ok(Array.isArray(route.departures) && route.departures.length > 0, `${route.id}: departures must be non-empty`);
    let prev = -1;
    for (const dep of route.departures) {
      assert.match(dep, TIME_RE, `${route.id}: invalid HH:MM time ${dep}`);
      const [h, m] = dep.split(":").map(Number);
      const mins = h * 60 + m;
      assert.ok(mins > prev, `${route.id}: departures not strictly ascending at ${dep}`);
      prev = mins;
    }
  }
}

assert.ok(Array.isArray(ferries.terminals) && ferries.terminals.length === 10, "ferry-routes.json must contain 10 verified ferry terminals");
const terminalIds = new Set();
for (const term of ferries.terminals) {
  assert.ok(typeof term.id === "string" && term.id.trim().length > 0, "terminal id must be non-empty");
  assert.ok(typeof term.name === "string" && term.name.trim().length > 0, `${term.id}: terminal name must be non-empty`);
  assert.ok(VALID_ISLANDS.has(term.island), `${term.id}: invalid island ${term.island}`);
  assertInMaltaBounds(term.lat, term.lon, `ferry-routes.json:${term.id}`);
  assert.ok(!terminalIds.has(term.id), `duplicate terminal id: ${term.id}`);
  terminalIds.add(term.id);
}

// 6. Validate README.md has no em/en dashes
const readmeRaw = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
assert.ok(!/[\u2013\u2014]/.test(readmeRaw), "README.md contains forbidden em/en dash");

console.log(
  `PASS: validated ${beachesGeo.features.length} beaches (GeoJSON/JSON/CSV parity, RFC 7946 bbox), ${transitHubs.hubs.length} transit hubs (${transitHubs.directLinks.length} direct links), ${ferries.services.length} ferry services (${routeCount} routes, ${ferries.terminals.length} terminals), all within Malta/Gozo bounds [${BOUNDS.minLat}..${BOUNDS.maxLat}, ${BOUNDS.minLon}..${BOUNDS.maxLon}].`,
);
