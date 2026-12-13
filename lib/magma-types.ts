// === RAW RESPONSE TYPES (MAGMA OPEN API v2) ===

export interface MagmaLoginResponse {
  token: string;
  type: "Bearer";
  days_remaining: number;
  expired_at: string;
}

export interface MagmaVolcanoListItem {
  ga_code: string;
  smithsonian_id: number | null;
  ga_nama_gapi: string;
  ga_kab_gapi: string | null;
  ga_prov_gapi: string | null;
  ga_koter_gapi: string | null;
  ga_elev_gapi: number;
  ga_lon_gapi: number;
  ga_lat_gapi: number;
  ga_status: number;
  has_vona: boolean;
  url: string;
  since?: {
    date: string;
    timezone_type: number;
    timezone: string;
  };
}

export interface MagmaVarItem {
  gunung_api: {
    code: string;
    nama: string;
    deskripsi: string;
    status: number;
    koordinat: {
      latitude: number;
      longitude: number;
    };
    elevation: number;
  };
  laporan_terakhir: {
    noticenumber: string;
    tanggal: string;
    dibuat_oleh: string;
    visual: {
      deskripsi: string;
      lainnya: string;
      foto: string | null;
    };
    klimatologi: {
      deskripsi: string;
    };
    gempa: {
      deskripsi: string[];
      grafik: string;
    };
    rekomendasi: string;
  };
  url: string;
  share?: {
    url: string;
    description: string;
    photo: string | null;
  };
}

export interface MagmaHighlightsResponse {
  gunung_api: {
    headers: Record<string, unknown>;
    exception: unknown;
    original: Array<{
      level: number;
      status: string;
      jumlah: number;
      daftar_gunungapi: Array<{ name: string; date: string }>;
    }>;
  };
  gerakan_tanah: {
    lokasi: string;
    date: string;
    url: string;
    zone: string;
  } | null;
  gempa_bumi: {
    lokasi: string;
    date: string;
    url: string;
    zone: string;
  } | null;
}

export interface MagmaPressReleaseListItem {
  id: string;
  title: string;
  route: string;
  letter_number: string;
  date: string;
  author: string;
  volcano: {
    code: string | null;
    name: string | null;
  } | null;
  thumbnail: string | null;
  detail_url: string;
}

export interface MagmaPressReleaseListResponse {
  data: MagmaPressReleaseListItem[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    from: number | null;
    last_page: number;
    path: string;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export interface MagmaPressReleaseAttachment {
  name: string;
  url: string;
  caption: string | null;
}

export interface MagmaPressReleaseDetailResponse {
  success: boolean;
  data: {
    id: string;
    title: string;
    route: string;
    letter_number: string;
    content: string;
    date: string;
    author: string;
    status: number;
    hit: number;
    volcano: {
      code: string | null;
      name: string | null;
    } | null;
    categories: string[];
    tags: string[];
    documents: MagmaPressReleaseAttachment[];
    maps: MagmaPressReleaseAttachment[];
    images: MagmaPressReleaseAttachment[];
    thumbnail: string | null;
    detail_url: string;
  };
}

// === NORMALIZED TYPES UNTUK FRONTEND GEOGUARD ===

export interface LiveHighlightsPayload {
  syncedAt: string;
  syncedAtWib: string;
  levels: Array<{
    level: number;
    status: string;
    jumlah: number;
    daftar_gunungapi: Array<{ name: string; date: string }>;
  }>;
  earthquake: {
    lokasi: string;
    date: string;
    url: string;
    zone: string;
  } | null;
  landslide: {
    lokasi: string;
    date: string;
    url: string;
    zone: string;
  } | null;
}

export interface NormalizedVarReport {
  noticeNumber: string;
  date: string;
  reporter: string;
  visual: string;
  visualOther: string;
  photoUrl: string | null;
  climatology: string;
  seismicity: string[];
  recommendation: string;
  shareUrl: string | null;
}

export interface LiveVolcanoItem {
  code: string;
  smithsonianId: number | null;
  name: string;
  regency: string;
  province: string;
  elevation: number;
  lat: number;
  lng: number;
  status: number;
  hasVona: boolean;
  statusSince: string | null;
  timezone: string;
  radiusKm: number;
  radiusExtracted: boolean;
  latestVar: NormalizedVarReport | null;
}

export interface VolcanoStatusSummary {
  level1: number;
  level2: number;
  level3: number;
  level4: number;
}

export interface LiveVolcanoesPayload {
  syncedAt: string;
  syncedAtWib: string;
  total: number;
  summary: VolcanoStatusSummary;
  volcanoes: LiveVolcanoItem[];
}

export interface LivePressReleaseItem extends MagmaPressReleaseListItem {
  isHoaxClarification: boolean;
}

// === TAMBAHAN RAW & NORMALIZED TYPES (PRIORITAS 1–4) ===

export interface MagmaPaginationMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  path: string;
  per_page: number;
  to: number | null;
  total: number;
}

export interface MagmaPaginationLinks {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
}

// 1. Gempa Bumi & Tsunami
export interface MagmaEarthquakeItem {
  id: string;
  judul: string;
  deskripsi: string;
  rekomendasi: string | null;
  date?: string;
  local_datetime: string;
  time_zone: string;
  magnitude: number;
  kedalaman: number;
  latitude: number;
  longitude: number;
  lokasi: string;
  kota_terdekat: string | null;
  zone?: string;
  intensitas: string | null;
  berpotensi_tsunami: boolean;
  url?: string;
  thumbnail: string | null;
  share?: {
    url: string;
    description: string;
  };
}

export interface MagmaEarthquakeListResponse {
  data: MagmaEarthquakeItem[];
  links: MagmaPaginationLinks;
  meta: MagmaPaginationMeta;
}

export interface MagmaEarthquakeDetailResponse {
  success: boolean;
  data: MagmaEarthquakeItem;
}

export interface LiveEarthquakeItem {
  id: string;
  title: string;
  location: string;
  nearestCity: string;
  localDatetime: string;
  timeZone: string;
  magnitude: number;
  depthKm: number;
  lat: number;
  lng: number;
  intensityMmi: string | null;
  tsunamiPotential: boolean;
  descriptionHtml: string;
  recommendationHtml: string | null;
  thumbnail: string | null;
  shareUrl: string | null;
}

export interface LiveEarthquakesPayload {
  syncedAt: string;
  syncedAtWib: string;
  data: LiveEarthquakeItem[];
  meta: MagmaPaginationMeta;
}

// 2. Gerakan Tanah (Longsor)
export interface MagmaGroundMovementListItem {
  id: string;
  judul: string;
  pelapor: string | null;
  local_datetime: string;
  updated_at: string | null;
  time_zone: string;
  iso_datetime: string;
  latitude: number | null;
  longitude: number | null;
  provinsi: string | null;
  kabupaten_kota: string | null;
  kecamatan: string | null;
  kelurahan: string | null;
  deskripsi: string | null;
  kerentanan: string | null;
  rekomendasi: string | null;
  url: string;
  thumbnail: string | null;
  share?: {
    url: string;
    description: string;
  };
}

export interface MagmaGroundMovementListResponse {
  data: MagmaGroundMovementListItem[];
  links: MagmaPaginationLinks;
  meta: MagmaPaginationMeta;
}

export interface MagmaGroundMovementDetailResponse {
  success: boolean;
  data: {
    laporan: {
      id: string;
      peta: string | null;
      pelapor: string;
      judul: string;
      local_date: string;
      local_time: string;
      local_datetime: string;
      time_zone: string;
      iso_datetime: string;
      updated_at: string;
      tingkat_kerentanan: string[];
      deskripsi: string;
      foto_sosialisasi: string | null;
      foto_kejadian: string[] | null;
    };
    rekomendasi: string[] | null;
    share?: {
      url: string;
      description: string;
    };
  };
}

export interface LiveGroundMovementItem {
  id: string;
  title: string;
  reporter: string;
  localDatetime: string;
  updatedAt: string | null;
  timeZone: string;
  isoDatetime: string;
  lat: number | null;
  lng: number | null;
  province: string | null;
  city: string | null;
  district: string | null;
  village: string | null;
  excerpt: string;
  vulnerability: string | null;
  recommendationExcerpt: string | null;
  thumbnail: string | null;
  shareUrl: string | null;
}

export interface LiveGroundMovementsPayload {
  syncedAt: string;
  syncedAtWib: string;
  data: LiveGroundMovementItem[];
  meta: MagmaPaginationMeta;
}

// 3. Gunung Api: VEN, VONA, Visual, Helicorder
export interface MagmaVenItem {
  id: string;
  code_ga: string;
  nama_gunung_api: string;
  latitude: number;
  longitude: number;
  elevation: number;
  local_date: string;
  local_time: string;
  local_datetime: string;
  time_zone: string;
  iso_datetime: string;
  foto: string | null;
  tingkat_aktivitas: string;
  rekomendasi: string;
  deskripsi: {
    visual: string;
    instrumental: string;
  };
  pelapor: string;
  share?: {
    url: string;
    description: string;
    photo: string | null;
  };
}

export interface MagmaVonaItem {
  uuid: string;
  noticenumber: string;
  issued: string;
  issued_utc: string;
  code_id: string;
  smithsonian_id: number | null;
  volcano: string;
  cu_code: "GREEN" | "YELLOW" | "ORANGE" | "RED" | string;
  prev_code: string | null;
  location: string;
  vas: string;
  vch_summit: number;
  vch_asl: number;
  vch_other: string;
  remarks: string | null;
  type: string;
  sent: boolean;
  volcano_information?: {
    code: string;
    name: string;
    latitude: number;
    longitude: number;
    elevation: number;
  };
  description: string;
  share?: {
    url: string;
    description: string;
  };
}

export interface MagmaVisualItem {
  id: string;
  volcano_code: string;
  volcano_name: string;
  station: string;
  sensor: string;
  hit: number;
  captured_at: string | null;
  urls: string[];
}

export interface MagmaHelicorderItem {
  id: number;
  volcano_code: string;
  volcano_name: string;
  scnl: string;
  station: string;
  channel: string;
  network: string;
  location: string;
  hit: number;
  preview: {
    token: string | null;
    original_file_name: string;
    url: string;
    caption: string | null;
  };
}

export interface MagmaOffsetListResponse<T> {
  success: boolean;
  data: {
    total: number;
    offset: number;
    limit: number;
    data: T[];
  };
}

// 4. Geohazard Dashboard & Wilayah Administratif
export interface MagmaDashboardStatistics {
  var: number;
  ven: number;
  vona: number;
}

export interface MagmaRektekEntry {
  date: string;
  context: string;
  url: string;
}

export interface MagmaDashboardRektek {
  lapsus: MagmaRektekEntry | null;
  "gerakan-tanah": MagmaRektekEntry | null;
  "analisis-geologi": MagmaRektekEntry | null;
}

export interface MagmaAreaItem {
  id: string;
  name: string;
}

// 5. Geospatial API (my-location & WMS layers)
export interface MagmaMyLocationData {
  provinsi: string | null;
  kab_kota: string | null;
  volcano: {
    id: number;
    object_id1?: number;
    namobj: string;
    fcode?: string;
    lcode?: string;
    remark: string;
    indga: number; // 1-3 (KRB resmi)
  } | null;
  volcano_advisory: {
    id?: number;
    namobj: string;
    remark: string;
    indga: number; // 0 (provisional/pemodelan, BUKAN KRB resmi)
  } | null;
  ground_movement: {
    id?: number;
    objectid?: number;
    unsur: string;
    keterangan: string;
    wilayah?: string;
    zona?: string;
  } | null;
  earthquake: {
    objectid?: number;
    krbid?: string;
    kelas: string;
    namobj: string;
  } | null;
  tsunami: {
    id?: number;
    unsur: string;
    wilayah?: string;
    tahun?: string | number;
    keterangan?: string;
  } | null;
}

export interface MagmaMyLocationResponse {
  success: boolean;
  data: MagmaMyLocationData;
}

export interface MagmaWmsLayersResponse {
  success: boolean;
  data: {
    workspaces: string[];
    layers: string[];
  };
}

// 6. CAP Atom Feed Entry
export interface CapFeedEntry {
  id: string;
  kind: "ven" | "vona" | "unknown";
  title: string;
  updated: string;
  summary: string;
  link: string;
}

// === NORMALIZER HELPERS ===

export function normalizeEarthquakeItem(
  item: MagmaEarthquakeItem,
): LiveEarthquakeItem {
  return {
    id: item.id,
    title: cleanMagmaText(item.judul),
    location: cleanMagmaText(item.lokasi),
    nearestCity: cleanMagmaText(item.kota_terdekat) || "-",
    localDatetime: item.local_datetime,
    timeZone: item.time_zone || item.zone || "WIB",
    magnitude: Number(item.magnitude) || 0,
    depthKm: Number(item.kedalaman) || 0,
    lat: Number(item.latitude),
    lng: Number(item.longitude),
    intensityMmi: item.intensitas ? cleanMagmaText(item.intensitas) : null,
    tsunamiPotential: Boolean(item.berpotensi_tsunami),
    descriptionHtml: item.deskripsi || "",
    recommendationHtml: item.rekomendasi || null,
    thumbnail: item.thumbnail || null,
    shareUrl: item.share?.url || item.url || null,
  };
}

export function normalizeGroundMovementItem(
  item: MagmaGroundMovementListItem,
): LiveGroundMovementItem {
  const lat =
    item.latitude !== null &&
    item.latitude !== undefined &&
    Number.isFinite(Number(item.latitude))
      ? Number(item.latitude)
      : null;
  const lng =
    item.longitude !== null &&
    item.longitude !== undefined &&
    Number.isFinite(Number(item.longitude))
      ? Number(item.longitude)
      : null;

  return {
    id: item.id,
    title: cleanMagmaText(item.judul),
    reporter: cleanMagmaText(item.pelapor) || "Tim Tanggap Darurat PVMBG",
    localDatetime: item.local_datetime,
    updatedAt: item.updated_at || null,
    timeZone: item.time_zone || "WIB",
    isoDatetime: item.iso_datetime,
    lat,
    lng,
    province: item.provinsi ? cleanMagmaText(item.provinsi) : null,
    city: item.kabupaten_kota ? cleanMagmaText(item.kabupaten_kota) : null,
    district: item.kecamatan ? cleanMagmaText(item.kecamatan) : null,
    village: item.kelurahan ? cleanMagmaText(item.kelurahan) : null,
    excerpt: cleanMagmaText(item.deskripsi),
    vulnerability: item.kerentanan ? cleanMagmaText(item.kerentanan) : null,
    recommendationExcerpt: item.rekomendasi
      ? cleanMagmaText(item.rekomendasi)
      : null,
    thumbnail: item.thumbnail || null,
    shareUrl: item.share?.url || item.url || null,
  };
}

// === PARSER & FORMATTER HELPERS ===

export function cleanMagmaText(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/&deg;/gi, "°")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export function formatWibTime(date: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
}

export function getFallbackRadiusKm(status: number): number {
  if (status >= 4) return 8;
  if (status === 3) return 4;
  if (status === 2) return 2;
  return 1;
}

function parseDistanceToKm(rawNum: string, unit: string): number | null {
  const num = Number.parseFloat(rawNum.replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) return null;
  const km = /^km|kilometer/i.test(unit) ? num : num / 1000;
  // Filter angka tidak masuk akal (mis. nomor telepon atau tahun)
  if (km < 0.1 || km > 35) return null;
  return Math.round(km * 100) / 100;
}

/**
 * Mengekstrak radius rekomendasi bahaya (km) dari teks rekomendasi resmi VAR PVMBG.
 * Prioritas 1: frasa eksplisit "radius X km / meter"
 * Prioritas 2: frasa sektoral "sejauh (maksimal) X km / meter"
 * Fallback: nilai default konservatif berdasarkan level status (1-4)
 */
export function extractRecommendedRadiusKm(
  recommendation: string | null | undefined,
  status: number,
): { radiusKm: number; extracted: boolean } {
  const text = cleanMagmaText(recommendation);
  if (!text) {
    return { radiusKm: getFallbackRadiusKm(status), extracted: false };
  }

  const radialPattern =
    /radius(?:\s+radial)?(?:\s+sejauh)?(?:\s+maksimal)?\s+(\d+(?:[.,]\d+)?)\s*(km|kilometer|m|meter)\b/gi;
  const radialMatches: number[] = [];

  for (const match of text.matchAll(radialPattern)) {
    const km = parseDistanceToKm(match[1], match[2]);
    if (km !== null) radialMatches.push(km);
  }

  if (radialMatches.length > 0) {
    return { radiusKm: Math.max(...radialMatches), extracted: true };
  }

  const sectoralPattern =
    /sejauh(?:\s+maksimal)?\s+(\d+(?:[.,]\d+)?)\s*(km|kilometer|m|meter)\b/gi;
  const sectoralMatches: number[] = [];

  for (const match of text.matchAll(sectoralPattern)) {
    const km = parseDistanceToKm(match[1], match[2]);
    if (km !== null) sectoralMatches.push(km);
  }

  if (sectoralMatches.length > 0) {
    return { radiusKm: Math.max(...sectoralMatches), extracted: true };
  }

  return { radiusKm: getFallbackRadiusKm(status), extracted: false };
}

export function normalizeVarItem(item: MagmaVarItem): NormalizedVarReport {
  const lap = item.laporan_terakhir;
  return {
    noticeNumber: lap.noticenumber,
    date: lap.tanggal,
    reporter: cleanMagmaText(lap.dibuat_oleh).replace(/#/g, ", "),
    visual: cleanMagmaText(lap.visual?.deskripsi),
    visualOther: cleanMagmaText(lap.visual?.lainnya),
    photoUrl: lap.visual?.foto || null,
    climatology: cleanMagmaText(lap.klimatologi?.deskripsi),
    seismicity: (lap.gempa?.deskripsi ?? [])
      .map((line) => cleanMagmaText(line))
      .filter(Boolean),
    recommendation: cleanMagmaText(lap.rekomendasi),
    shareUrl: item.share?.url || null,
  };
}

export function isHoaxPressRelease(title: string): boolean {
  return /hoak|hoax|klarifikasi|konfirmasi\s+video|isu\s+tidak\s+benar/i.test(
    title,
  );
}