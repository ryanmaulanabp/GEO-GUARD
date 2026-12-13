import "server-only";
import {
  formatWibTime,
  type CapFeedEntry,
  type LiveEarthquakeItem,
  type LiveEarthquakesPayload,
  type LiveGroundMovementItem,
  type LiveGroundMovementsPayload,
  type LiveHighlightsPayload,
  type LivePressReleaseItem,
  type LiveVolcanoItem,
  type LiveVolcanoesPayload,
  type MagmaAreaItem,
  type MagmaPressReleaseDetailResponse,
  type VolcanoStatusSummary,
} from "@/lib/magma-types";
import { SIMULATION_HAZARDS, SIMULATION_VOLCANOES } from "@/lib/simulation-data";

export function getFallbackVolcanoesPayload(): LiveVolcanoesPayload & {
  fallback: true;
} {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10) + " 06:00:00";

  const summary: VolcanoStatusSummary = {
    level1: 0,
    level2: 0,
    level3: 0,
    level4: 0,
  };

  const volcanoes: LiveVolcanoItem[] = SIMULATION_VOLCANOES.map((v) => {
    if (v.status === 4) summary.level4 += 1;
    else if (v.status === 3) summary.level3 += 1;
    else if (v.status === 2) summary.level2 += 1;
    else summary.level1 += 1;

    return {
      code: v.code,
      smithsonianId: null,
      name: v.name,
      regency: v.province,
      province: v.province,
      elevation: v.elevation,
      lat: v.lat,
      lng: v.lng,
      status: v.status,
      hasVona: Boolean(v.hasVona),
      statusSince: dateStr,
      timezone: "Asia/Jakarta",
      radiusKm: v.radiusKm,
      radiusExtracted: true,
      latestVar: {
        noticeNumber: `CADANGAN-${v.code}-01`,
        date: dateStr,
        reporter: `Pos Pengamatan G. ${v.name}, PVMBG (Snapshot Cadangan)`,
        visual: v.activityNote,
        visualOther: "",
        photoUrl: null,
        climatology: "Data cuaca pos pengamatan tersedia saat koneksi MAGMA pulih.",
        seismicity: [v.activityNote],
        recommendation: `Patuhi radius bahaya ${v.radiusKm} km dari kawah aktif G. ${v.name} dan pantau kanal resmi PVMBG.`,
        shareUrl: `https://magma.esdm.go.id/v1/gunung-api/laporan?code=${v.code}`,
      },
    };
  });

  return {
    syncedAt: now.toISOString(),
    syncedAtWib: formatWibTime(now),
    total: volcanoes.length,
    summary,
    volcanoes,
    fallback: true,
  };
}

export function getFallbackHighlightsPayload(): LiveHighlightsPayload & {
  fallback: true;
} {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const byLevel = (lvl: number) =>
    SIMULATION_VOLCANOES.filter((v) => v.status === lvl).map((v) => ({
      name: v.name,
      date: dateStr,
    }));

  return {
    syncedAt: now.toISOString(),
    syncedAtWib: formatWibTime(now),
    levels: [
      { level: 4, status: "Awas", jumlah: byLevel(4).length, daftar_gunungapi: byLevel(4) },
      { level: 3, status: "Siaga", jumlah: byLevel(3).length, daftar_gunungapi: byLevel(3) },
      { level: 2, status: "Waspada", jumlah: byLevel(2).length, daftar_gunungapi: byLevel(2) },
      { level: 1, status: "Normal", jumlah: byLevel(1).length, daftar_gunungapi: byLevel(1) },
    ],
    earthquake: {
      lokasi: "62 km Barat Daya Pelabuhanratu, Jawa Barat (M 6.7 • Snapshot)",
      date: dateStr,
      url: "https://magma.esdm.go.id/v1/gempabumi-tsunami/kajian",
      zone: "WIB",
    },
    landslide: {
      lokasi: "Cugenang–Puncak, Kab. Cianjur, Jawa Barat (Snapshot)",
      date: dateStr,
      url: "https://magma.esdm.go.id/v1/gerakan-tanah/tanggapan",
      zone: "WIB",
    },
    fallback: true,
  };
}

export function getFallbackEarthquakesPayload(): LiveEarthquakesPayload & {
  fallback: true;
} {
  const now = new Date();
  const isoDate = now.toISOString().slice(0, 16).replace("T", " ");

  const eqEvents = SIMULATION_HAZARDS.filter(
    (h) => h.category === "earthquake",
  );

  const data: LiveEarthquakeItem[] = eqEvents.map((eq, idx) => ({
    id: eq.id,
    title: eq.title,
    location: eq.locationLabel,
    nearestCity: eq.locationLabel,
    localDatetime: isoDate,
    timeZone: "WIB",
    magnitude: eq.magnitude ?? 5.0,
    depthKm: 12 + idx * 4,
    lat: eq.lat,
    lng: eq.lng,
    intensityMmi: idx === 0 ? "VI–VII MMI" : "IV–V MMI",
    tsunamiPotential: (eq.magnitude ?? 0) >= 7.0,
    descriptionHtml: `<p>${eq.summary}</p>`,
    recommendationHtml:
      "<p>Waspadai gempa susulan dan periksa kondisi struktur bangunan sebelum kembali masuk.</p>",
    thumbnail: null,
    shareUrl: "https://magma.esdm.go.id/v1/gempabumi-tsunami/kajian",
  }));

  return {
    syncedAt: now.toISOString(),
    syncedAtWib: formatWibTime(now),
    data,
    meta: {
      current_page: 1,
      from: 1,
      last_page: 1,
      path: "/api/magma/earthquakes",
      per_page: data.length,
      to: data.length,
      total: data.length,
    },
    fallback: true,
  };
}

export function getFallbackGroundMovementsPayload(): LiveGroundMovementsPayload & {
  fallback: true;
} {
  const now = new Date();
  const isoStr = now.toISOString();
  const localStr = isoStr.slice(0, 16).replace("T", " ");

  const lsEvents = SIMULATION_HAZARDS.filter((h) => h.category === "landslide");

  const data: LiveGroundMovementItem[] = lsEvents.map((ls) => ({
    id: ls.id,
    title: ls.title,
    reporter: "Tim Tanggap Darurat Gerakan Tanah PVMBG (Snapshot)",
    localDatetime: localStr,
    updatedAt: localStr,
    timeZone: "WIB",
    isoDatetime: isoStr,
    lat: ls.lat,
    lng: ls.lng,
    province: ls.locationLabel.split(",").pop()?.trim() || "Jawa Barat",
    city: ls.locationLabel,
    district: null,
    village: null,
    excerpt: ls.summary,
    vulnerability: ls.severityLabel,
    recommendationExcerpt:
      "Hindari lereng terjal saat hujan deras dan pantau retakan tanah di sekitar permukiman.",
    thumbnail: null,
    shareUrl: "https://magma.esdm.go.id/v1/gerakan-tanah/tanggapan",
  }));

  return {
    syncedAt: isoStr,
    syncedAtWib: formatWibTime(now),
    data,
    meta: {
      current_page: 1,
      from: 1,
      last_page: 1,
      path: "/api/magma/ground-movement",
      per_page: data.length,
      to: data.length,
      total: data.length,
    },
    fallback: true,
  };
}

type FallbackPressEntry = {
  list: LivePressReleaseItem;
  detail: MagmaPressReleaseDetailResponse["data"];
};

const FALLBACK_PRESS_ENTRIES: FallbackPressEntry[] = [
  {
    list: {
      id: "pr-lewotobi-2026",
      title:
        "Laporan Khusus Peningkatan Aktivitas Vulkanik G. Lewotobi Laki-laki — Level IV (Awas)",
      route: "laporan-khusus-g-lewotobi-laki-laki-level-iv-awas",
      letter_number: "482.Lap/GL.03/BGV/2026",
      date: "2026-12-13T06:00:00Z",
      author: "Tim Tanggap Darurat PVMBG",
      volcano: { code: "LWO", name: "Lewotobi Laki-Laki" },
      thumbnail: null,
      detail_url: "https://magma.esdm.go.id/v1/press-release",
      isHoaxClarification: false,
    },
    detail: {
      id: "pr-lewotobi-2026",
      title:
        "Laporan Khusus Peningkatan Aktivitas Vulkanik G. Lewotobi Laki-laki — Level IV (Awas)",
      route: "laporan-khusus-g-lewotobi-laki-laki-level-iv-awas",
      letter_number: "482.Lap/GL.03/BGV/2026",
      content:
        "<p>Berdasarkan hasil pemantauan visual dan instrumental, aktivitas G. Lewotobi Laki-laki berada pada tingkat aktivitas <strong>Level IV (Awas)</strong>.</p><p>Masyarakat dan pengunjung dilarang beraktivitas di dalam radius <strong>7–8 km</strong> dari pusat erupsi serta mewaspadai potensi banjir lahar hujan pada sungai-sungai yang berhulu di puncak gunung.</p>",
      date: "2026-12-13T06:00:00Z",
      author: "Tim Tanggap Darurat PVMBG",
      status: 1,
      hit: 1420,
      volcano: { code: "LWO", name: "Lewotobi Laki-Laki" },
      categories: ["Laporan Khusus", "Gunung Api"],
      tags: ["Lewotobi", "LevelIV", "PVMBG"],
      documents: [],
      maps: [],
      images: [],
      thumbnail: null,
      detail_url: "https://magma.esdm.go.id/v1/press-release",
    },
  },
  {
    list: {
      id: "pr-hoaks-tsunami-jawa",
      title:
        "[KLARIFIKASI HOAKS] Pesan Berantai Prediksi Jam Terjadinya Gempa Besar dan Tsunami Pantai Selatan",
      route: "klarifikasi-hoaks-gempa-dan-tsunami-pantai-selatan",
      letter_number: "475.Lap/GL.03/BGV/2026",
      date: "2026-12-11T15:10:00Z",
      author: "Bidang Mitigasi Gempa Bumi dan Tsunami PVMBG",
      volcano: null,
      thumbnail: null,
      detail_url: "https://magma.esdm.go.id/v1/press-release",
      isHoaxClarification: true,
    },
    detail: {
      id: "pr-hoaks-tsunami-jawa",
      title:
        "[KLARIFIKASI HOAKS] Pesan Berantai Prediksi Jam Terjadinya Gempa Besar dan Tsunami Pantai Selatan",
      route: "klarifikasi-hoaks-gempa-dan-tsunami-pantai-selatan",
      letter_number: "475.Lap/GL.03/BGV/2026",
      content:
        "<p>Menanggapi pesan berantai mengenai jadwal pasti gempa bumi tektonik dan tsunami di pesisir selatan Jawa, PVMBG menegaskan informasi tersebut adalah <strong>HOAKS</strong>.</p><p>Hingga saat ini kejadian gempa bumi tidak dapat diprediksi secara pasti tanggal maupun jamnya. Masyarakat diimbau merujuk informasi resmi dari PVMBG (MAGMA Indonesia) dan BMKG.</p>",
      date: "2026-12-11T15:10:00Z",
      author: "Bidang Mitigasi Gempa Bumi dan Tsunami PVMBG",
      status: 1,
      hit: 3120,
      volcano: null,
      categories: ["Klarifikasi", "Anti-Hoaks"],
      tags: ["GempaBumi", "Tsunami", "AntiHoaks"],
      documents: [],
      maps: [],
      images: [],
      thumbnail: null,
      detail_url: "https://magma.esdm.go.id/v1/press-release",
    },
  },
  {
    list: {
      id: "pr-merapi-siaga",
      title:
        "Evaluasi Aktivitas Kubah Lava & Guguran Awan Panas G. Merapi — Level III (Siaga)",
      route: "evaluasi-aktivitas-kubah-lava-g-merapi-level-iii-siaga",
      letter_number: "469.Lap/GL.03/BGV/2026",
      date: "2026-12-10T09:30:00Z",
      author: "BPPTKG — PVMBG",
      volcano: { code: "MER", name: "Merapi" },
      thumbnail: null,
      detail_url: "https://magma.esdm.go.id/v1/press-release",
      isHoaxClarification: false,
    },
    detail: {
      id: "pr-merapi-siaga",
      title:
        "Evaluasi Aktivitas Kubah Lava & Guguran Awan Panas G. Merapi — Level III (Siaga)",
      route: "evaluasi-aktivitas-kubah-lava-g-merapi-level-iii-siaga",
      letter_number: "469.Lap/GL.03/BGV/2026",
      content:
        "<p>Suplai magma pada kubah lava barat daya G. Merapi masih berlangsung dengan potensi guguran lava dan awan panas guguran di sektor selatan–barat daya.</p><p>Masyarakat diminta menjauhi alur Sungai Boyong (5 km) serta Sungai Bedog, Krasak, dan Bebeng (maksimal 7 km).</p>",
      date: "2026-12-10T09:30:00Z",
      author: "BPPTKG — PVMBG",
      status: 1,
      hit: 1850,
      volcano: { code: "MER", name: "Merapi" },
      categories: ["Laporan Khusus", "Gunung Api"],
      tags: ["Merapi", "BPPTKG", "Siaga"],
      documents: [],
      maps: [],
      images: [],
      thumbnail: null,
      detail_url: "https://magma.esdm.go.id/v1/press-release",
    },
  },
];

export function getFallbackPressReleasesPayload(search?: string) {
  const q = (search || "").trim().toLowerCase();
  const list = FALLBACK_PRESS_ENTRIES.map((e) => e.list).filter((item) => {
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      (item.volcano?.name || "").toLowerCase().includes(q) ||
      item.letter_number.toLowerCase().includes(q)
    );
  });

  return {
    data: list,
    meta: {
      current_page: 1,
      from: list.length ? 1 : null,
      last_page: 1,
      path: "/api/magma/press-release",
      per_page: 15,
      to: list.length || null,
      total: list.length,
    },
    links: { first: null, last: null, prev: null, next: null },
    fallback: true,
  };
}

export function getFallbackPressReleaseDetail(route: string) {
  const clean = route.trim().toLowerCase();
  const match = FALLBACK_PRESS_ENTRIES.find(
    (e) => e.list.route.toLowerCase() === clean,
  );
  return match ? match.detail : null;
}

export function getFallbackCapFeedPayload() {
  const now = new Date();
  const entries: CapFeedEntry[] = [
    {
      id: "urn:magma:ven:lwo:cadangan",
      kind: "ven",
      title: "VEN — G. Lewotobi Laki-laki (Level IV Awas)",
      updated: now.toISOString(),
      summary: "Status Level IV (Awas), patuhi radius bahaya 7–8 km (Snapshot Cadangan).",
      link: "https://magma.esdm.go.id/v1/gunung-api/erupsi",
    },
    {
      id: "urn:magma:vona:mer:cadangan",
      kind: "vona",
      title: "VONA — G. Merapi (Orange / Siaga)",
      updated: now.toISOString(),
      summary: "Aktivitas guguran lava sektor barat daya–selatan (Snapshot Cadangan).",
      link: "https://magma.esdm.go.id/v1/gunung-api/vona",
    },
  ];

  return {
    syncedAt: now.toISOString(),
    syncedAtWib: formatWibTime(now),
    feedUpdated: now.toISOString(),
    entries,
    attribution: "Sumber: MAGMA Indonesia, PVMBG (Snapshot Cadangan)",
    disclaimer:
      "Aplikasi ini bukan merupakan kanal peringatan resmi PVMBG / Badan Geologi.",
    fallback: true,
  };
}

export const FALLBACK_PROVINCES: MagmaAreaItem[] = [
  { id: "32", name: "Jawa Barat" },
  { id: "33", name: "Jawa Tengah" },
  { id: "34", name: "DI Yogyakarta" },
  { id: "35", name: "Jawa Timur" },
  { id: "12", name: "Sumatera Utara" },
  { id: "13", name: "Sumatera Barat" },
  { id: "51", name: "Bali" },
  { id: "53", name: "Nusa Tenggara Timur" },
  { id: "71", name: "Sulawesi Utara" },
  { id: "82", name: "Maluku Utara" },
];
