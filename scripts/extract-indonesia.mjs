import fs from "node:fs";
import path from "node:path";
import { feature } from "topojson-client";

const topoPath = path.join(
  process.cwd(),
  "node_modules",
  "world-atlas",
  "countries-50m.json",
);
const topology = JSON.parse(fs.readFileSync(topoPath, "utf8"));
const countries = feature(topology, topology.objects.countries);

const indonesia = countries.features.find(
  (f) => String(f.id) === "360" || f.properties?.name === "Indonesia",
);

if (!indonesia) {
  throw new Error("Feature Indonesia (ISO 360) tidak ditemukan.");
}

// Bulatkan ke 3 angka desimal (~110m) agar ringan di GPU maupun CPU Leaflet
const roundCoords = (node) =>
  Array.isArray(node[0])
    ? node.map(roundCoords)
    : [Math.round(node[0] * 1e3) / 1e3, Math.round(node[1] * 1e3) / 1e3];

const output = {
  type: "Feature",
  properties: { name: "Indonesia" },
  geometry: {
    type: indonesia.geometry.type,
    coordinates: roundCoords(indonesia.geometry.coordinates),
  },
};

const outPath = path.join(process.cwd(), "lib", "indonesia-geo.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(output));

console.log(
  `Ekstrak garis pantai Indonesia (50m) selesai: ${outPath} (${(
    fs.statSync(outPath).size / 1024
  ).toFixed(1)} KB)`,
);