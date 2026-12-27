# Malta & Gozo Open Data

MIT-licensed geographic, coastal wind-shelter, public transport, and ferry dataset for **Malta**, **Gozo**, and **Comino**.

Built from verified public civic and geographic coordinates with zero authentication, zero API keys, and zero personal data. Ready to drop into MapLibre GL JS, Leaflet, QGIS, PostGIS, DuckDB, or Python/Node scripts.

## Dataset Inventory

| File | Format | Records | Description |
| --- | --- | --- | --- |
| [`data/beaches.geojson`](data/beaches.geojson) | RFC 7946 GeoJSON | 35 beaches | All major Malta (19), Gozo (12), and Comino (4) beaches with WGS84 `[lon, lat]` coordinates, Blue Flag status, coastal facing azimuth, sheltered wind direction, and Maltese wind compass metadata. |
| [`data/beaches.json`](data/beaches.json) | JSON | 35 beaches | Structured JSON equivalent of `beaches.geojson` plus the 8-point Maltese wind compass reference (`Tramuntana`, `Grigal`, `Lvant`, `Xlokk`, `Nofsinhar`, `Lbic`, `Punent`, `Majjistral`). |
| [`data/beaches.csv`](data/beaches.csv) | RFC 4180 CSV | 35 rows | Flat tabular export with 1:1 row and coordinate parity with `beaches.geojson`. |
| [`data/transit-hubs.json`](data/transit-hubs.json) | JSON | 14 hubs | Major Malta and Gozo Tallinja bus hubs, stop reference codes, coordinates, day/direct/airport/night routes, ferry handoffs, inter-hub links, and winter 2026-27 reference fares. |
| [`data/ferry-routes.json`](data/ferry-routes.json) | JSON | 3 operators, 6 routes, 10 terminals | Recurring `Europe/Malta` departure timetables for Gozo Channel, Gozo Highspeed Fast Ferry, and Valletta Harbour ferries, plus coordinates for 10 ferry terminals and Comino boat landings. |

## Schema Reference

### `data/beaches.geojson` / `data/beaches.json` / `data/beaches.csv`

Each beach feature includes:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Stable slug (e.g. `beach-ramla-bay`, `beach-golden-bay`). |
| `name` | `string` | Primary English or Maltese bay name. |
| `altName` | `string \| null` | Traditional Maltese or alternate name when applicable. |
| `locality` | `string` | Local council / village name. |
| `island` | `"Malta" \| "Gozo" \| "Comino"` | Island group. |
| `kind` | `string` | `Sandy beach`, `Red-sand beach`, `Lagoon`, `Rocky cove`, `Natural pool`, `Pebble bay`, or `Perched beach`. |
| `blueFlag` | `boolean` | Blue Flag beach certification flag. |
| `rank` | `1 \| 2` | Prominence tier (`1` primary, `2` secondary/secluded). |
| `facing` | `N\|NE\|E\|SE\|S\|SW\|W\|NW` | Compass direction the bay opens toward. |
| `facingDegrees` | `number` | Opening azimuth in degrees (`0` to `315`). |
| `exposedWindMaltese` | `string` | Traditional Maltese wind name blowing directly onshore into the bay. |
| `shelteredFrom` | `N\|NE\|E\|SE\|S\|SW\|W\|NW` | Opposite compass direction shielded by cliffs/land behind the bay. |
| `shelteredWindMaltese` | `string` | Traditional Maltese wind name the bay is sheltered from. |
| `inletShelterBonus` | `number` | Topographic enclosure bonus (`0` to `28`) for deep coves, sea gorges, and inland lagoons. |
| `lat`, `lon` | `number` | WGS84 decimal coordinates inside `[35.75..36.12, 14.15..14.60]`. GeoJSON uses RFC 7946 `[lon, lat]`. |
| `summary` | `string` | Concise factual coastal description. |
| `url` | `string` | Live wind-scored beach status at `https://www.maltakings.com/pulse`. |

### `data/transit-hubs.json`

Top-level keys:
- `metadata`: version, timezone (`Europe/Malta`), timetable season, and bounding box.
- `hubs`: 14 hub objects (`valletta`, `airport-mla`, `sliema`, `st-julians-paceville`, `cirkewwa`, `mgarr-gozo`, `victoria-gozo`, `mdina`, `marsaxlokk`, `golden-bay-mellieha`, `xlendi`, `marsalforn`, `ramla-bay`, `blue-grotto`) with coordinates, stop hints, stop references, travel times, categorized routes, and ferry connections.
- `directLinks`: 33 undirected single-seat bus links between hubs with route codes and estimated minute ranges.
- `nightCorridors`: active Tallinja night corridors (`N11`, `N13`, `N48`, `N91`).
- `fares`: reference Tallinja single, direct (`TD`), night, and multi-day Explore fares.
- `officialSources`: links to Malta Public Transport, Gozo Channel, Gozo Highspeed, and Valletta Ferry Services.

### `data/ferry-routes.json`

Top-level keys:
- `timezone`: `"Europe/Malta"`
- `services`: 3 service groups (`gozo-channel`, `fast-ferry`, `harbour`), each with directional routes, crossing duration in minutes, cadence note, and recurring `HH:MM` daily departure arrays.
- `terminals`: 10 verified ferry terminals and boat arrival landings across Malta, Gozo, and Comino with coordinates and served routes.

## Quick Usage

### Load `beaches.geojson` directly in MapLibre GL JS

```js
map.addSource("malta-beaches", {
  type: "geojson",
  data: "https://raw.githubusercontent.com/nexuslinkproductions/malta-gozo-open-data/main/data/beaches.geojson",
});

map.addLayer({
  id: "malta-beaches-points",
  type: "circle",
  source: "malta-beaches",
  paint: {
    "circle-radius": 6,
    "circle-color": "#0ea5e9",
    "circle-stroke-width": 1.5,
    "circle-stroke-color": "#ffffff",
  },
});
```

### Filter beaches sheltered from a Majjistral (NW) wind in Node.js

```js
import fs from "node:fs";

const { beaches } = JSON.parse(fs.readFileSync("./data/beaches.json", "utf8"));
const calmInMajjistral = beaches.filter((b) => b.shelteredFrom === "NW");
console.log(calmInMajjistral.map((b) => `${b.name} (${b.island})`));
```

### Load with Python `csv` or `pandas`

```python
import pandas as pd

url = "https://raw.githubusercontent.com/nexuslinkproductions/malta-gozo-open-data/main/data/beaches.csv"
df = pd.read_csv(url)
print(df[df["blue_flag"] == True][["name", "island", "facing", "sheltered_from"]])
```

## Validation

Zero dependencies required (Node.js 18+):

```bash
npm test
```

The validation script (`scripts/validate.mjs`) checks:
- RFC 7946 GeoJSON `FeatureCollection` and `bbox` validity
- WGS84 bounds `[35.75..36.12, 14.15..14.60]` for every beach, transit hub, and ferry terminal
- Exact row, ID, name, and coordinate parity across `beaches.geojson`, `beaches.json`, and `beaches.csv`
- Compass azimuth symmetry (`facing` vs `shelteredFrom`) and ascending `HH:MM` ferry departure times
- Zero empty names or duplicate IDs

## Live Interactive Tools

This dataset powers live civic and navigation tools across Malta and Gozo:
- [Malta Kings 3D World](https://www.maltakings.com/world): interactive 3D MapLibre terrain map of Malta, Gozo, and Comino with 2,138 bus stops, 35 wind-scored beaches, ferry terminals, and local businesses.
- [Island Pulse](https://www.maltakings.com/pulse): live Maltese wind compass, calm-beach shelter scores, and real-time ferry countdowns.
- [Visit & Transport Guide](https://www.maltakings.com/visit): pocket Tallinja bus planner, airport express routes, and Gozo ferry handoffs.
- [Malta & Gozo Directory](https://www.maltakings.com/directory): verified local businesses and services across all localities.
- [Nexus Link Malta Hub](https://nexuslink.gg/malta/): digital engineering and local platform projects in Malta and Gozo.

## Official Timetable & Marine Sources

Always confirm live weather advisories and holiday timetable changes against official operators:
- Malta Public Transport (Tallinja): https://www.publictransport.com.mt/
- Gozo Channel: https://www.gozochannel.com/ferry/schedule/
- Gozo Highspeed Fast Ferry: https://gozohighspeed.com/pages/schedule
- Valletta Ferry Services: https://www.vallettaferryservices.com/

## License

[MIT](LICENSE) - Copyright (c) 2026 Malta Kings / Nexus Link.
