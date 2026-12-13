import type { DataSourceMode, UserLocation } from "@/components/types";
import { VOLCANO_STATUS_META } from "@/components/types";
import type { VolcanoRecord } from "@/lib/volcano-geometry";
import {
  getEarthquakeIconPath,
  getLandslideIconPath,
  getTsunamiIconPath,
  getVonaIconPath,
  type IconFormat,
} from "@/lib/hazard-icons";

export const INDONESIA_SIM_BOUNDS = {
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
} as const;

export function isWithinIndonesiaBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= INDONESIA_SIM_BOUNDS.minLat &&
    lat <= INDONESIA_SIM_BOUNDS.maxLat &&
    lng >= INDONESIA_SIM_BOUNDS.minLng &&
    lng <= INDONESIA_SIM_BOUNDS.maxLng
  );
}

export type SimulationHazardCategory =
  | "earthquake"
  | "tsunami"
  | "landslide"
  | "vona";

export interface SimulationVolcanoRecord extends VolcanoRecord {
  vonaColor?: "green" | "yellow" | "orange" | "red";
  activityNote: string;
}

export interface SimulationHazardEvent {
  id: string;
  category: SimulationHazardCategory;
  title: string;
  locationLabel: string;
  lat: number;
  lng: number;
  /** Radius area dampak / peringatan dalam km */
  impactRadiusKm: number;
  severityLevel: "low" | "moderate" | "high" | "critical";
  severityLabel: string;
  hex: string;
  summary: string;
  /** Parameter khusus untuk memilih ikon asset yang tepat */
  magnitude?: number;
  tsunamiLevel?: "none" | "advisory" | "warning";
  landslideLevel?: "low" | "medium" | "high" | "event";
  vonaColor?: "green" | "yellow" | "orange" | "red";
  timestampLabel: string;
}

export interface SimulationPreset {
  id: string;
  label: string;
  region: string;
  hint: string;
  coords: UserLocation;
}

export interface SimulationExposureItem {
  id: string;
  kind: "volcano" | SimulationHazardCategory;
  title: string;
  subtitle: string;
  distanceKm: number;
  thresholdKm: number;
  relation: "inside" | "buffer" | "outside";
  severityLabel: string;
  hex: string;
  summary: string;
  iconPath: string;
}

export interface SimulationEvaluation {
  zone: "safe" | "advisory" | "hazard";
  zoneLabel: string;
  headline: string;
  situationPicture: string;
  mitigationSteps: string[];
  exposures: SimulationExposureItem[];
  activeThreatCount: number;
}

/** Dataset gunung api lengkap (Level I–IV + Erupsi/VONA) untuk mode simulasi */
export const SIMULATION_VOLCANOES: SimulationVolcanoRecord[] = [
  {
    code: "LWO",
    name: "Lewotobi Laki-Laki",
    status: 4,
    lat: -8.5419,
    lng: 122.7689,
    radiusKm: 8,
    province: "Nusa Tenggara Timur",
    elevation: 1584,
    hasVona: true,
    vonaColor: "red",
    activityNote:
      "Erupsi eksplosif berulang dengan kolom abu ±5.000 m dan potensi awan panas guguran serta lontaran batu pijar.",
  },
  {
    code: "RUA",
    name: "Ruang",
    status: 4,
    lat: 2.3031,
    lng: 125.3683,
    radiusKm: 7,
    province: "Sulawesi Utara",
    elevation: 725,
    hasVona: true,
    vonaColor: "red",
    activityNote:
      "Aktivitas erupsi tinggi disertai hujan abu tebal dan potensi runtuhan tubuh gunung ke laut.",
  },
  {
    code: "MER",
    name: "Merapi",
    status: 3,
    lat: -7.5407,
    lng: 110.4457,
    radiusKm: 7,
    province: "DI Yogyakarta & Jawa Tengah",
    elevation: 2968,
    hasVona: true,
    vonaColor: "orange",
    activityNote:
      "Guguran lava pijar dan awan panas guguran mengarah ke sektor barat daya–selatan (Kali Bebeng, Boyong, Krasak).",
  },
  {
    code: "SMR",
    name: "Semeru",
    status: 3,
    lat: -8.1077,
    lng: 112.9224,
    radiusKm: 8,
    province: "Jawa Timur",
    elevation: 3676,
    hasVona: true,
    vonaColor: "orange",
    activityNote:
      "Letusan strombolian dan potensi awan panas serta banjir lahar di sepanjang aliran Besuk Kobokan.",
  },
  {
    code: "MRP",
    name: "Marapi",
    status: 3,
    lat: -0.381,
    lng: 100.473,
    radiusKm: 4.5,
    province: "Sumatera Barat",
    elevation: 2891,
    hasVona: true,
    vonaColor: "orange",
    activityNote:
      "Erupsi freatik–magmatik sesekali dengan bahaya banjir lahar dingin di lembah sungai berhulu di puncak.",
  },
  {
    code: "SIN",
    name: "Sinabung",
    status: 2,
    lat: 3.17,
    lng: 98.392,
    radiusKm: 3,
    province: "Sumatera Utara",
    elevation: 2460,
    hasVona: false,
    vonaColor: "yellow",
    activityNote:
      "Hembusan asap putih tipis–sedang dari kawah, potensi guguran lava lokal di sektor tenggara.",
  },
  {
    code: "TKP",
    name: "Tangkuban Parahu",
    status: 2,
    lat: -6.77,
    lng: 107.6,
    radiusKm: 2,
    province: "Jawa Barat",
    elevation: 2084,
    hasVona: false,
    vonaColor: "yellow",
    activityNote:
      "Peningkatan hembusan gas vulkanik (H2S/SO2) di sekitar Kawah Ratu dan Kawah Ecoma.",
  },
  {
    code: "SLM",
    name: "Slamet",
    status: 2,
    lat: -7.242,
    lng: 109.208,
    radiusKm: 2,
    province: "Jawa Tengah",
    elevation: 3428,
    hasVona: false,
    vonaColor: "yellow",
    activityNote:
      "Kegempaan embusan meningkat di atas latar normal; pendakian dibatasi di luar radius 2 km.",
  },
  {
    code: "AGU",
    name: "Agung",
    status: 1,
    lat: -8.343,
    lng: 115.508,
    radiusKm: 1,
    province: "Bali",
    elevation: 3142,
    hasVona: false,
    vonaColor: "green",
    activityNote: "Aktivitas vulkanik stabil pada tingkat normal.",
  },
  {
    code: "GAM",
    name: "Gamalama",
    status: 1,
    lat: 0.8,
    lng: 127.33,
    radiusKm: 1,
    province: "Maluku Utara",
    elevation: 1715,
    hasVona: false,
    vonaColor: "green",
    activityNote: "Aktivitas dasar stabil, tidak teramati gejala peningkatan.",
  },
];

/** Dataset geohazard non-gunung api (Gempa, Tsunami, Gerakan Tanah, VONA) untuk simulasi lengkap */
export const SIMULATION_HAZARDS: SimulationHazardEvent[] = [
  // Gempa Bumi
  {
    id: "eq-mentawai",
    category: "earthquake",
    title: "Gempa Megathrust Mentawai M 7.3",
    locationLabel: "85 km Barat Daya Siberut, Sumatera Barat",
    lat: -1.85,
    lng: 98.78,
    impactRadiusKm: 130,
    severityLevel: "critical",
    severityLabel: "M 7.3 • Major",
    hex: "#ef4444",
    magnitude: 7.3,
    summary:
      "Kedalaman 18 km (VI–VII MMI). Guncangan sangat kuat berpotensi merusak bangunan non-tahan gempa dan memicu tsunami.",
    timestampLabel: "Simulasi • 12 menit lalu",
  },
  {
    id: "eq-sukabumi",
    category: "earthquake",
    title: "Gempa Selatan Sukabumi M 6.7",
    locationLabel: "62 km Barat Daya Pelabuhanratu, Jawa Barat",
    lat: -7.42,
    lng: 106.32,
    impactRadiusKm: 90,
    severityLevel: "high",
    severityLabel: "M 6.7 • Strong",
    hex: "#f97316",
    magnitude: 6.7,
    summary:
      "Kedalaman 22 km (V–VI MMI). Guncangan kuat terasa di pesisir selatan Jawa Barat hingga Bandung Raya.",
    timestampLabel: "Simulasi • 25 menit lalu",
  },
  {
    id: "eq-palu",
    category: "earthquake",
    title: "Gempa Sesar Palu-Koro M 6.2",
    locationLabel: "18 km Utara Palu, Sulawesi Tengah",
    lat: -0.76,
    lng: 119.86,
    impactRadiusKm: 60,
    severityLevel: "high",
    severityLabel: "M 6.2 • Strong",
    hex: "#f97316",
    magnitude: 6.2,
    summary:
      "Kedalaman dangkal 10 km (VI MMI). Waspada gempa susulan dan potensi retakan tanah/likuefaksi lokal.",
    timestampLabel: "Simulasi • 40 menit lalu",
  },
  {
    id: "eq-lombok",
    category: "earthquake",
    title: "Gempa Lombok Utara M 5.4",
    locationLabel: "24 km Timur Laut Tanjung, NTB",
    lat: -8.21,
    lng: 116.29,
    impactRadiusKm: 35,
    severityLevel: "moderate",
    severityLabel: "M 5.4 • Moderate",
    hex: "#facc15",
    magnitude: 5.4,
    summary:
      "Kedalaman 15 km (IV MMI). Guncangan dirasakan jelas di dalam rumah; tidak berpotensi tsunami.",
    timestampLabel: "Simulasi • 1 jam lalu",
  },
  {
    id: "eq-garut",
    category: "earthquake",
    title: "Gempa Darat Garut M 4.6",
    locationLabel: "14 km Tenggara Garut, Jawa Barat",
    lat: -7.31,
    lng: 107.98,
    impactRadiusKm: 18,
    severityLevel: "low",
    severityLabel: "M 4.6 • Minor",
    hex: "#38bdf8",
    magnitude: 4.6,
    summary:
      "Kedalaman 12 km (III MMI). Getaran ringan dirasakan sebagian warga setempat.",
    timestampLabel: "Simulasi • 2 jam lalu",
  },

  // Tsunami
  {
    id: "tsu-mentawai",
    category: "tsunami",
    title: "Peringatan Tsunami Mentawai–Padang",
    locationLabel: "Pesisir Barat Sumatera Barat",
    lat: -1.12,
    lng: 99.68,
    impactRadiusKm: 45,
    severityLevel: "critical",
    severityLabel: "Warning • 3–6 m",
    hex: "#0284c7", // Biru laut (sesuai ikon tsunami-warning)
    tsunamiLevel: "warning",
    summary:
      "Estimasi gelombang 3–6 m di pesisir terbuka. Evakuasi segera ke dataran tinggi (>20 m mdpl) menjauhi pantai.",
    timestampLabel: "Simulasi • Aktif",
  },
  {
    id: "tsu-pelabuhanratu",
    category: "tsunami",
    title: "Peringatan Tsunami Pelabuhanratu",
    locationLabel: "Teluk Pelabuhanratu–Ujung Genteng, Jawa Barat",
    lat: -6.99,
    lng: 106.54,
    impactRadiusKm: 32,
    severityLevel: "critical",
    severityLabel: "Warning • 2–4 m",
    hex: "#0284c7", // Biru laut (sesuai ikon tsunami-warning)
    tsunamiLevel: "warning",
    summary:
      "Potensi gelombang 2–4 m dipicu gempa selatan Sukabumi. Jauhi muara sungai dan garis pantai hingga status dicabut.",
    timestampLabel: "Simulasi • Aktif",
  },
  {
    id: "tsu-cilacap",
    category: "tsunami",
    title: "Waspada Tsunami Pesisir Selatan Jawa",
    locationLabel: "Pesisir Cilacap–Pangandaran",
    lat: -7.74,
    lng: 108.92,
    impactRadiusKm: 28,
    severityLevel: "moderate",
    severityLabel: "Advisory • 0.5–1.5 m",
    hex: "#f59e0b", // Kuning/Amber (sesuai ikon tsunami-advisory)
    tsunamiLevel: "advisory",
    summary:
      "Potensi arus kuat dan kenaikan muka air 0,5–1,5 m. Hentikan aktivitas pantai dan pantau sirene resmi.",
    timestampLabel: "Simulasi • Aktif",
  },

  // Gerakan Tanah / Longsor
  {
    id: "ls-cianjur",
    category: "landslide",
    title: "Kejadian Longsor Cianjur–Puncak",
    locationLabel: "Cugenang–Puncak, Jawa Barat",
    lat: -6.782,
    lng: 107.048,
    impactRadiusKm: 12,
    severityLevel: "critical",
    severityLabel: "Kejadian Aktif",
    hex: "#ef4444", // Merah (sesuai ikon landslide-event)
    landslideLevel: "event",
    summary:
      "Longsoran lereng aktif menutup sebagian badan jalan; retakan mahkota lereng berpotensi memicu longsor susulan saat hujan.",
    timestampLabel: "Simulasi • Terjadi Hari Ini",
  },
  {
    id: "ls-lembang",
    category: "landslide",
    title: "Kerentanan Longsor Tinggi Lembang",
    locationLabel: "Lembang–Cisarua, Bandung Barat",
    lat: -6.818,
    lng: 107.619,
    impactRadiusKm: 14,
    severityLevel: "high",
    severityLabel: "Kerentanan Tinggi",
    hex: "#f97316", // Oranye (sesuai ikon landslide-high)
    landslideLevel: "high",
    summary:
      "Lereng curam zona Sesar Lembang dengan tanah lapuk jenuh air. Waspada tanda retakan tanah dan mata air keruh.",
    timestampLabel: "Simulasi • Peringatan Hujan",
  },
  {
    id: "ls-banjarnegara",
    category: "landslide",
    title: "Kerentanan Longsor Tinggi Banjarnegara",
    locationLabel: "Karangkobar–Kalibening, Jawa Tengah",
    lat: -7.275,
    lng: 109.718,
    impactRadiusKm: 16,
    severityLevel: "high",
    severityLabel: "Kerentanan Tinggi",
    hex: "#f97316", // Oranye (sesuai ikon landslide-high)
    landslideLevel: "high",
    summary:
      "Curah hujan tinggi (>100 mm/hari) pada perbukitan curam berpotensi memicu gerakan tanah tipe rayapan hingga longsoran cepat.",
    timestampLabel: "Simulasi • Peringatan Hujan",
  },
  {
    id: "ls-garut-selatan",
    category: "landslide",
    title: "Kerentanan Longsor Menengah Garut",
    locationLabel: "Cikajang–Pakenjeng, Jawa Barat",
    lat: -7.405,
    lng: 107.765,
    impactRadiusKm: 15,
    severityLevel: "moderate",
    severityLabel: "Kerentanan Menengah",
    hex: "#facc15", // Kuning (sesuai ikon landslide-medium)
    landslideLevel: "medium",
    summary:
      "Berpotensi terjadi longsoran terutama di sekitar tebing jalan dan lembah sungai bila hujan lebat berlangsung >2 jam.",
    timestampLabel: "Simulasi • Siaga Cuaca",
  },

  // Gerakan Tanah / Longsor
  {
    id: "ls-cianjur",
    category: "landslide",
    title: "Kejadian Longsor Cianjur–Puncak",
    locationLabel: "Cugenang–Puncak, Jawa Barat",
    lat: -6.782,
    lng: 107.048,
    impactRadiusKm: 12,
    severityLevel: "critical",
    severityLabel: "Kejadian Aktif",
    hex: "#a855f7",
    landslideLevel: "event",
    summary:
      "Longsoran lereng aktif menutup sebagian badan jalan; retakan mahkota lereng berpotensi memicu longsor susulan saat hujan.",
    timestampLabel: "Simulasi • Terjadi Hari Ini",
  },
  {
    id: "ls-lembang",
    category: "landslide",
    title: "Kerentanan Longsor Tinggi Lembang",
    locationLabel: "Lembang–Cisarua, Bandung Barat",
    lat: -6.818,
    lng: 107.619,
    impactRadiusKm: 14,
    severityLevel: "high",
    severityLabel: "Kerentanan Tinggi",
    hex: "#9333ea",
    landslideLevel: "high",
    summary:
      "Lereng curam zona Sesar Lembang dengan tanah lapuk jenuh air. Waspada tanda retakan tanah dan mata air keruh.",
    timestampLabel: "Simulasi • Peringatan Hujan",
  },
  {
    id: "ls-banjarnegara",
    category: "landslide",
    title: "Kerentanan Longsor Tinggi Banjarnegara",
    locationLabel: "Karangkobar–Kalibening, Jawa Tengah",
    lat: -7.275,
    lng: 109.718,
    impactRadiusKm: 16,
    severityLevel: "high",
    severityLabel: "Kerentanan Tinggi",
    hex: "#9333ea",
    landslideLevel: "high",
    summary:
      "Curah hujan tinggi (>100 mm/hari) pada perbukitan curam berpotensi memicu gerakan tanah tipe rayapan hingga longsoran cepat.",
    timestampLabel: "Simulasi • Peringatan Hujan",
  },
  {
    id: "ls-garut-selatan",
    category: "landslide",
    title: "Kerentanan Longsor Menengah Garut",
    locationLabel: "Cikajang–Pakenjeng, Jawa Barat",
    lat: -7.405,
    lng: 107.765,
    impactRadiusKm: 15,
    severityLevel: "moderate",
    severityLabel: "Kerentanan Menengah",
    hex: "#c084fc",
    landslideLevel: "medium",
    summary:
      "Berpotensi terjadi longsoran terutama di sekitar tebing jalan dan lembah sungai bila hujan lebat berlangsung >2 jam.",
    timestampLabel: "Simulasi • Siaga Cuaca",
  },

  // Sebaran Abu VONA
  {
    id: "vona-lewotobi",
    category: "vona",
    title: "VONA RED – Sebaran Abu Lewotobi",
    locationLabel: "Koridor Udara Flores Timur (Barat Daya)",
    lat: -8.61,
    lng: 122.64,
    impactRadiusKm: 32,
    severityLevel: "critical",
    severityLabel: "VONA RED",
    hex: "#ef4444",
    vonaColor: "red",
    summary:
      "Hujan abu vulkanik pekat terbawa angin ke arah barat daya hingga ketinggian 21.000 ft; jarak pandang berkurang drastis.",
    timestampLabel: "Simulasi • VONA Aktif",
  },
  {
    id: "vona-merapi",
    category: "vona",
    title: "VONA ORANGE – Sebaran Abu Merapi",
    locationLabel: "Koridor Barat Merapi (Magelang–Sleman)",
    lat: -7.56,
    lng: 110.33,
    impactRadiusKm: 20,
    severityLevel: "high",
    severityLabel: "VONA ORANGE",
    hex: "#f97316",
    vonaColor: "orange",
    summary:
      "Potensi hujan abu tipis hingga sedang mengikuti arah angin dominan ke barat. Gunakan masker N95 dan pelindung mata.",
    timestampLabel: "Simulasi • VONA Aktif",
  },
];

export const SIMULATION_PRESETS: SimulationPreset[] = [
  {
    id: "preset-merapi",
    label: "Lereng G. Merapi",
    region: "Sleman, DIY",
    hint: "Radius Siaga + Abu VONA",
    coords: { lat: -7.588, lng: 110.422 },
  },
  {
    id: "preset-pelabuhanratu",
    label: "Pesisir Pelabuhanratu",
    region: "Sukabumi, Jabar",
    hint: "Gempa M 6.7 + Tsunami",
    coords: { lat: -6.992, lng: 106.548 },
  },
  {
    id: "preset-lembang",
    label: "Lembang",
    region: "Bandung Barat",
    hint: "Longsor Tinggi + Tangkuban",
    coords: { lat: -6.814, lng: 107.618 },
  },
  {
    id: "preset-flores",
    label: "Lereng Lewotobi",
    region: "Flores Timur, NTT",
    hint: "Awas Level IV + VONA Red",
    coords: { lat: -8.565, lng: 122.735 },
  },
  {
    id: "preset-denpasar",
    label: "Denpasar",
    region: "Bali",
    hint: "Contoh Zona Aman",
    coords: { lat: -8.6705, lng: 115.2126 },
  },
];

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getSimulationHazardIconPath(
  hazard: SimulationHazardEvent,
  format: IconFormat,
): string {
  switch (hazard.category) {
    case "earthquake":
      return getEarthquakeIconPath(hazard.magnitude ?? 5, format);
    case "tsunami":
      return getTsunamiIconPath(hazard.tsunamiLevel ?? "advisory", format);
    case "landslide":
      return getLandslideIconPath(hazard.landslideLevel ?? "medium", format);
    case "vona":
      return getVonaIconPath(hazard.vonaColor ?? "orange", format);
  }
}

export function evaluateSimulationLocation(
  location: UserLocation | null,
  volcanoes: VolcanoRecord[],
  hazards: SimulationHazardEvent[],
  dataSource: DataSourceMode,
  iconFormat: IconFormat,
): SimulationEvaluation | null {
  if (!location) return null;

  const exposures: SimulationExposureItem[] = [];

  // 1. Evaluasi terhadap gunung api (dari live API maupun sampel)
  const volcanoCandidates = volcanoes
    .map((v) => {
      const distanceKm = haversineKm(location.lat, location.lng, v.lat, v.lng);
      const bufferKm = Math.max(v.radiusKm * 1.6, v.radiusKm + 4);
      const relation: "inside" | "buffer" | "outside" =
        distanceKm <= v.radiusKm
          ? "inside"
          : distanceKm <= bufferKm
            ? "buffer"
            : "outside";
      return { v, distanceKm, relation };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const relevantVolcanoes = volcanoCandidates.filter(
    (item, idx) => item.relation !== "outside" || idx === 0,
  );

  for (const { v, distanceKm, relation } of relevantVolcanoes.slice(0, 3)) {
    const meta = VOLCANO_STATUS_META[v.status] ?? VOLCANO_STATUS_META[1];
    const simVol = v as Partial<SimulationVolcanoRecord>;
    const iconFile = v.hasVona
      ? `/icons/${iconFormat}/volcano/volcano-level-${Math.max(1, Math.min(4, v.status))}-erupting.${iconFormat}`
      : `/icons/${iconFormat}/volcano/volcano-level-${Math.max(1, Math.min(4, v.status))}-${
          v.status === 4
            ? "awas"
            : v.status === 3
              ? "siaga"
              : v.status === 2
                ? "waspada"
                : "normal"
        }.${iconFormat}`;

    exposures.push({
      id: `vol-${v.code}`,
      kind: "volcano",
      title: `G. ${v.name}`,
      subtitle: `${v.province} • Radius VAR ${v.radiusKm} km`,
      distanceKm,
      thresholdKm: v.radiusKm,
      relation,
      severityLabel: meta.label,
      hex: meta.hex,
      summary:
        simVol.activityNote ||
        `Berstatus ${meta.label} dengan batas radius rekomendasi ${v.radiusKm} km dari pusat kawah.`,
      iconPath: iconFile,
    });
  }

  // 2. Evaluasi terhadap multi-hazard simulasi (gempa, tsunami, gerakan tanah, VONA)
  for (const h of hazards) {
    const distanceKm = haversineKm(location.lat, location.lng, h.lat, h.lng);
    const bufferKm = h.impactRadiusKm * 1.35;
    const relation: "inside" | "buffer" | "outside" =
      distanceKm <= h.impactRadiusKm
        ? "inside"
        : distanceKm <= bufferKm
          ? "buffer"
          : "outside";

    if (relation !== "outside") {
      exposures.push({
        id: h.id,
        kind: h.category,
        title: h.title,
        subtitle: h.locationLabel,
        distanceKm,
        thresholdKm: h.impactRadiusKm,
        relation,
        severityLabel: h.severityLabel,
        hex: h.hex,
        summary: h.summary,
        iconPath: getSimulationHazardIconPath(h, iconFormat),
      });
    }
  }

  // Urutkan: inside dulu, lalu buffer, lalu jarak terdekat
  const rankRelation = { inside: 0, buffer: 1, outside: 2 } as const;
  exposures.sort(
    (a, b) =>
      rankRelation[a.relation] - rankRelation[b.relation] ||
      a.distanceKm - b.distanceKm,
  );

  const insideItems = exposures.filter((e) => e.relation === "inside");
  const bufferItems = exposures.filter((e) => e.relation === "buffer");

  const hasCriticalInside = insideItems.some((e) => {
    if (e.kind === "volcano") {
      const matched = volcanoes.find((v) => `vol-${v.code}` === e.id);
      return (matched?.status ?? 1) >= 2;
    }
    const matched = hazards.find((h) => h.id === e.id);
    return (
      matched?.severityLevel === "critical" || matched?.severityLevel === "high"
    );
  });

  const zone: "safe" | "advisory" | "hazard" = hasCriticalInside
    ? "hazard"
    : insideItems.length > 0 || bufferItems.length > 0
      ? "advisory"
      : "safe";

  const activeKinds = new Set(
    [...insideItems, ...bufferItems].map((item) => item.kind),
  );

  // Gambaran situasi di lokasi simulasi
  let headline = "Kondisi Lokasi Relatif Aman";
  let situationPicture =
    dataSource === "live"
      ? "Titik simulasi berada di luar radius rekomendasi gunung api aktif pada data live MAGMA saat ini."
      : "Titik simulasi berada di luar seluruh radius bahaya gunung api, guncangan gempa kuat, peringatan tsunami, maupun zona kerentanan longsor aktif.";

  if (zone === "hazard") {
    headline = "Paparan Bahaya Tinggi — Evakuasi Prioritas";
    const descriptions: string[] = [];
    if (activeKinds.has("tsunami")) {
      descriptions.push(
        "Sirene peringatan tsunami aktif di pesisir; risiko gelombang tinggi menghantam garis pantai dan muara sungai.",
      );
    }
    if (activeKinds.has("volcano")) {
      descriptions.push(
        "Lokasi berada tepat di dalam radius larangan aktivitas PVMBG; rawan paparan awan panas, lontaran material pijar, dan gas vulkanik.",
      );
    }
    if (activeKinds.has("earthquake")) {
      descriptions.push(
        "Guncangan gempa terasa sangat kuat (V–VII MMI); benda berat dapat jatuh dan bangunan non-struktural rentan retak.",
      );
    }
    if (activeKinds.has("landslide")) {
      descriptions.push(
        "Lereng di sekitar titik rawan mengalami pergerakan tanah/longsor, terutama saat hujan lebat.",
      );
    }
    if (activeKinds.has("vona")) {
      descriptions.push(
        "Hujan abu vulkanik menurunkan jarak pandang dan mengganggu saluran pernapasan.",
      );
    }
    situationPicture = descriptions.join(" ");
  } else if (zone === "advisory") {
    headline = "Zona Penyangga / Waspada Geohazard";
    const descriptions: string[] = [];
    if (activeKinds.has("volcano") || activeKinds.has("vona")) {
      descriptions.push(
        "Berada dekat batas radius gunung api atau jalur sebaran abu vulkanik; berpotensi mengalami hujan abu tipis hingga sedang.",
      );
    }
    if (activeKinds.has("earthquake")) {
      descriptions.push(
        "Getaran gempa terasa ringan–sedang; tetap waspadai potensi gempa susulan.",
      );
    }
    if (activeKinds.has("tsunami")) {
      descriptions.push(
        "Wilayah pesisir berstatus waspada kenaikan muka air dan arus balik kuat.",
      );
    }
    if (activeKinds.has("landslide")) {
      descriptions.push(
        "Dekat zona kerentanan gerakan tanah; hindari tebing curam dan bantaran sungai saat hujan deras.",
      );
    }
    situationPicture =
      descriptions.join(" ") ||
      "Lokasi berada di dekat area terdampak geohazard; tingkatkan kewaspadaan dan pantau pembaruan resmi.";
  }

  // Langkah mitigasi dinamis sesuai kombinasi ancaman
  const mitigationSteps: string[] = [];
  if (activeKinds.has("tsunami")) {
    mitigationSteps.push(
      "Segera menjauh dari pantai dan muara menuju dataran tinggi (>20 m mdpl) mengikuti rambu jalur evakuasi tsunami.",
    );
  }
  if (activeKinds.has("volcano")) {
    mitigationSteps.push(
      "Kosongkan area di dalam radius rekomendasi PVMBG dan jauhi lembah/aliran sungai yang berhulu di puncak (jalur lahar).",
    );
  }
  if (activeKinds.has("earthquake")) {
    mitigationSteps.push(
      "Lakukan Drop–Cover–Hold On saat guncangan, lalu keluar ke ruang terbuka menjauhi kaca, tiang listrik, dan bangunan retak.",
    );
  }
  if (activeKinds.has("landslide")) {
    mitigationSteps.push(
      "Amati retakan tanah, pohon miring, atau air sumur keruh; segera mengungsi jika hujan deras turun >2 jam berturut-turut.",
    );
  }
  if (activeKinds.has("vona") || activeKinds.has("volcano")) {
    mitigationSteps.push(
      "Gunakan masker N95/medis, kacamata pelindung, tutup ventilasi rumah, serta lindungi sumber air bersih dari abu vulkanik.",
    );
  }
  if (mitigationSteps.length === 0) {
    mitigationSteps.push(
      "Siapkan tas siaga bencana (air minum, P3K, senter, dokumen penting) dan catat lokasi titik kumpul terdekat.",
      "Pantau pembaruan resmi PVMBG/MAGMA Indonesia dan BMKG sebelum beraktivitas di area lereng atau pesisir.",
    );
  }

  const zoneLabel =
    zone === "hazard"
      ? "Zona Bahaya"
      : zone === "advisory"
        ? "Zona Waspada"
        : "Zona Aman";

  return {
    zone,
    zoneLabel,
    headline,
    situationPicture,
    mitigationSteps: mitigationSteps.slice(0, 4),
    exposures,
    activeThreatCount: insideItems.length + bufferItems.length,
  };
}