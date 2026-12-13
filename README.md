# GeoGuard Indonesia

**Platform Pemantauan Multi-Bencana Geologi Real-Time & Evaluasi Zona Aman Berbasis MAGMA Open API v2**

> **Atribusi & Penafian Resmi:**
> Seluruh data kebencanaan geologi pada aplikasi ini bersumber dari **MAGMA Indonesia, PVMBG (Pusat Vulkanologi dan Mitigasi Bencana Geologi — Badan Geologi, Kementerian ESDM)**.
> **GeoGuard bukan merupakan kanal peringatan resmi PVMBG / Badan Geologi.** Aplikasi ini tidak mengubah, menafsirkan ulang, ataupun memprakirakan status tingkat aktivitas gunung api maupun kejadian bencana di luar data resmi MAGMA Indonesia.

---

## Tautan Proyek

- **Repository GitHub:** `<isi-url-repository-github-tim>`
- **Demo Aplikasi (HTTPS):** `<isi-url-vercel-aplikasi>`
- **Video Demonstrasi:** `<isi-url-video-demo>`

---

## 1. Deskripsi Aplikasi & Permasalahan yang Diselesaikan

Indonesia berada di pertemuan lempeng tektonik aktif dan Cincin Api Pasifik dengan puluhan gunung api aktif, gempa bumi tektonik, potensi tsunami, dan kerentanan gerakan tanah (longsor). Di lapangan, masyarakat awam masih menghadapi beberapa kendala utama:

1. **Informasi multi-bencana tersebar di banyak halaman:** Pengguna harus berpindah halaman untuk memantau status gunung api (VAR/VEN/VONA), kajian gempa bumi, tanggapan gerakan tanah, hingga klarifikasi hoaks.
2. **Kesulitan menerjemahkan koordinat & istilah teknis:** Rekomendasi teknis seperti radius larangan aktivitas (km), KRB I–III, skala MMI, dan VONA sulit langsung dipahami hubungannya dengan posisi tempat tinggal pengguna.
3. **Maraknya hoaks kebencanaan di media sosial:** Video erupsi lama atau isu tsunami palsu sering memicu kepanikan warga.
4. **Keterbatasan perangkat pengguna:** Aplikasi peta 3D sering berat pada laptop/ponsel tanpa akselerasi GPU.

**GeoGuard** menyatukan seluruh data resmi **MAGMA Open API v2** ke dalam satu peta interaktif adaptif (**3D Globe** + **2D Lite Mode otomatis**), dilengkapi **Evaluasi Zona Aman 4 Dimensi**, **Panel Berita & Anti-Hoaks PVMBG**, **Simulator Skenario Geohazard**, serta **AI Disaster Assistant** yang menjawab berbasis data resmi MAGMA secara *real-time*.

---

## 2. Fitur Utama & Cara Kerja

- **Peta Interaktif 3D Globe & 2D Adaptive Lite Mode:** Menggunakan **MapLibre GL** untuk visualisasi 3D Globe dan otomatis beralih ke **Leaflet 2D + SVG statis** apabila browser tidak memiliki akselerasi GPU (*software renderer*) agar tetap ringan.
- **Pemantauan Multi-Bencana Live:**
  - **Gunung Api:** Status Level I–IV, laporan aktivitas periodik (**VAR**), ekstraksi otomatis radius larangan aktivitas dari teks rekomendasi resmi, kejadian letusan (**VEN**), peringatan penerbangan (**VONA**), kamera pemantauan (**CCTV/IRCAM**), dan seismogram (**Helicorder**).
  - **Gempa Bumi & Potensi Tsunami:** Kajian geologi gempa bumi, magnitudo, kedalaman, intensitas MMI, serta visualisasi otomatis area terdampak tsunami apabila data API menandai `berpotensi_tsunami: true`.
  - **Gerakan Tanah (Longsor):** Daftar & detail tanggapan lapangan PVMBG lengkap dengan foto dokumentasi, filter wilayah administratif (provinsi), dan validasi batas koordinat Indonesia (`lat -11.5..6.5`, `lng 94.5..141.5`) agar anomali koordinat tidak terplot di luar wilayah Indonesia.
- **Visualisasi Radius Berbasis Tingkat Risiko:** Warna lingkaran radius pada peta otomatis menyesuaikan tingkat risiko masing-masing bencana (Hijau/Normal, Kuning/Waspada, Oranye/Siaga, Merah/Awas, Biru/Tsunami) disertai 3 zona konsentris saat objek dipilih.
- **Evaluasi Zona Aman (`my-location` 4 Dimensi):** Memeriksa koordinat GPS atau lokasi pilihan terhadap poligon resmi PVMBG (KRB Gunung Api, Kerentanan Gerakan Tanah, KRB Gempa Bumi, dan KRB Tsunami), termasuk menampilkan catatan `volcano_advisory` secara terpisah sebagai info pemodelan provisional (bukan KRB resmi).
- **Overlay GeoServer WMS:** Mendukung lapisan peta WMS PVMBG (`EPSG:3857`, WMS 1.1.1) melalui proxy backend dengan kontrol transparansi.
- **Berita Resmi & Klarifikasi Anti-Hoaks:** Menampilkan daftar & isi lengkap Laporan Khusus PVMBG (HTML disanitasi aman) beserta lampiran PDF, peta KRB, dan filter khusus klarifikasi hoaks.
- **Notifikasi CAP Feed:** Memantau *Atom Feed* Common Alerting Protocol (VEN & VONA) secara berkala.
- **Mode Simulasi Geohazard:** Memungkinkan pengguna memilih titik di wilayah Indonesia untuk mensimulasikan paparan multi-bencana menggunakan dataset sampel tanpa mencampur data resmi Mode Live.
- **AI Disaster Assistant (RAG):** Merangkum status, rekomendasi resmi, evaluasi lokasi, serta klarifikasi hoaks langsung dari cache server MAGMA dengan *guardrail* ketat anti-prediksi dan anti-halusinasi.

---

## 3. Arsitektur & Pemanfaatan MAGMA Open API v2

Seluruh permintaan ke `/api/v2/**` diproses **eksklusif melalui Server-Side Route Handlers (Next.js App Router)** sehingga `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, dan Bearer token tidak pernah terekspos ke browser klien.

### Mekanisme Keamanan & Efisiensi API (`lib/magma-client.ts`)
- **Kepatuhan Limit Login 1x/Jam:** Mendukung *reuse* token aktif via `MAGMA_API_TOKEN` dan penyimpanan cache token lokal + jeda otomatis jika menerima `429 Retry-After`.
- **Caching Server-Side & Deduplikasi:** Setiap respons di-cache di server (TTL 45 detik hingga 6 jam sesuai sifat data) dengan deduplikasi *in-flight* dan antrean maksimal 3 koneksi paralel ke upstream agar aman terhadap batas 60 req/menit dan 5.000 req/hari.
- **Prioritas DNS IPv4 (`ipv4first`):** Mencegah *connect timeout* 10 detik pada Node.js di lingkungan Windows/ISP tertentu.

### Pemetaan Endpoint MAGMA yang Digunakan

| Route Internal GeoGuard | Endpoint Resmi MAGMA Open API v2 | Kegunaan |
| :--- | :--- | :--- |
| *(Internal Auth)* | `POST /api/login/stakeholder` | Autentikasi Bearer token (server-side, limit 1x/jam) |
| `GET /api/magma/volcanoes` | `GET /api/v2/volcano/list`, `GET /api/v2/volcano/var` | Katalog gunung api aktif, status Level I–IV, & VAR terbaru |
| `GET /api/magma/volcanoes/[code]` | `GET /api/v2/volcano/var/:code`, `/var/filter` | Riwayat VAR per gunung api |
| `GET /api/magma/volcanoes/[code]/hazards` | `GET /api/v2/volcano/ven/filter`, `/vona/filter`, `/visual`, `/visual/:id/detail`, `/helicorder`, `/helicorder/:scnl/detail` | Letusan (VEN), penerbangan (VONA), CCTV/Thermal, & seismogram Helicorder |
| `GET /api/magma/earthquakes` & `/[id]` | `GET /api/v2/earthquake-tsunami`, `/filter`, `/:id` | Daftar, filter, & detail kajian geologi gempa bumi dan potensi tsunami |
| `GET /api/magma/ground-movement` & `/[id]` | `GET /api/v2/ground-movement`, `/filter`, `/:id` | Daftar, filter, & detail tanggapan gerakan tanah + foto lapangan |
| `GET /api/magma/highlights` | `GET /api/v2/home/esdm` | Sorotan terbaru lintas bencana |
| `GET /api/magma/dashboard` | `GET /api/v2/geohazard-dashboard/statistics`, `/rektek`, `/volcano/ven/latest`, `/volcano/vona/latest` | Statistik harian VAR/VEN/VONA & rekomendasi teknis terbaru |
| `GET /api/magma/press-release` & `/[route]` | `GET /api/v2/press-release`, `/:route` | Laporan khusus PVMBG & klarifikasi hoaks |
| `GET /api/magma/area` | `GET /api/v2/area/provinces`, `/cities`, `/districts` | Referensi wilayah administratif untuk filter gerakan tanah |
| `GET /api/magma/my-location` | `GET /api/public/geohazard/my-location` | Evaluasi *point-in-polygon* zona bahaya 4 dimensi (No Auth) |
| `GET /api/magma/wms` & `/layers` | `GET /api/public/geohazard/map-layer/wms`, `/layers` | Proxy tile GeoServer WMS & daftar workspace (No Auth) |
| `GET /api/magma/cap` | `GET /api/public/cap/feed` | Feed peringatan dini CAP Atom XML (No Auth) |

---

## 4. Teknologi, Dependensi, & Lisensi

Seluruh komponen perangkat lunak inti aplikasi berbasis *open source*:

| Komponen / Library | Versi | Sumber | Lisensi | Kegunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Next.js** | `16.5.1` | [vercel/next.js](https://github.com/vercel/next.js) | MIT | Framework fullstack App Router & API proxy |
| **React & React DOM** | `19.3.1` | [facebook/react](https://github.com/facebook/react) | MIT | Library antarmuka pengguna |
| **TypeScript** | `^5` | [microsoft/TypeScript](https://github.com/microsoft/TypeScript) | Apache-2.0 | Pengetikan statis (*strict mode*) |
| **Tailwind CSS** | `4.3.3` | [tailwindlabs/tailwindcss](https://github.com/tailwindlabs/tailwindcss) | MIT | Styling utility-first & tema Dark/Light |
| **MapLibre GL JS** | `6.22.0` | [maplibre/maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js) | BSD-3-Clause | Mesin peta 3D Globe & WebGL |
| **Leaflet** | `1.9.4` | [Leaflet/Leaflet](https://github.com/Leaflet/Leaflet) | BSD-2-Clause | Peta 2D & fallback Mode Ringan (CPU) |
| **Three.js** | `^0.187.0` | [mrdoob/three.js](https://github.com/mrdoob/three.js) | MIT | Render 3D maskot interaktif |
| **Motion** | `^15.0.2` | [motiondivision/motion](https://github.com/motiondivision/motion) | MIT | Animasi transisi UI |
| **Lucide React** | `^1.90.0` | [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | ISC | Ikon antarmuka vektor |
| **Base UI (`@base-ui/react`)** | `^1.9.0` | [mui/base-ui](https://github.com/mui/base-ui) | MIT | Primitif komponen aksesibel |
| **CVA (`class-variance-authority`)** | `^0.7.1` | [joe-bell/cva](https://github.com/joe-bell/cva) | Apache-2.0 | Manajemen varian komponen UI |
| **shadcn & tw-animate-css** | `^4.24.1` / `^1.4.0` | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | MIT | Utilitas komponen & animasi Tailwind |
| **world-atlas & topojson-client** | `^2.0.2` / `^3.1.0` | [topojson/world-atlas](https://github.com/topojson/world-atlas) | ISC | Ekstraksi batas garis pantai Indonesia (50m) |
| **server-only** | `^0.0.1` | [vercel/next.js](https://github.com/vercel/next.js) | MIT | Proteksi modul kredensial sisi server |
| **EOX Sentinel-2 Cloudless** | `2024` | [s2maps.eu](https://s2maps.eu) | CC BY 4.0 | Basemap citra satelit (alternatif: OSM ODbL) |
| **MAGMA Open API v2** | `v2` | PVMBG — Badan Geologi KESDM | Ketentuan Kompetisi | Sumber data kebencanaan geologi resmi |

**Catatan Layanan AI Runtime:** Endpoint AI (`/api/assistant`) menggunakan protokol standar *OpenAI-compatible* via native `fetch` tanpa SDK *proprietary*. Saat demo online digunakan model *open-weight* melalui **OpenRouter** (`meta/muse-ember-1.1:free`), dan dapat langsung dialihkan ke runtime **Ollama** lokal (*open source*) hanya melalui perubahan konfigurasi environment.

---

## 5. Petunjuk Instalasi & Penggunaan Lokal

### Prasyarat
- **Node.js** versi `20.x` atau lebih baru (`node -v`)
- **npm** versi `10.x` atau lebih baru (`npm -v`)
- Kredensial **MAGMA Open API v2** (`MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, atau `MAGMA_API_TOKEN` aktif)
- API Key **OpenRouter** (untuk fitur AI Disaster Assistant) atau **Ollama** lokal

### Langkah 1: Clone Repository & Install Dependensi

```bash
git clone <url-repository-github-tim>
cd <nama-folder-proyek>
npm install
```

### Langkah 2: Konfigurasi Environment Variables

Salin berkas contoh `.env.example` menjadi `.env.local` di root proyek (sejajar dengan `package.json`):

```bash
cp .env.example .env.local
```

Isi `.env.local` dengan kredensial yang valid (**jangan pernah meng-commit `.env.local` ke Git**):

```env
# === MAGMA Open API v2 (Server-Side Only — JANGAN pakai prefix NEXT_PUBLIC_) ===
MAGMA_BASE_URL=[https://vsi.esdm.go.id/data](https://vsi.esdm.go.id/data)
MAGMA_APP_ID=isi-app-id-uuid-dari-pvmbg
MAGMA_SECRET_KEY=isi-secret-key-dari-pvmbg

# Sangat disarankan: isi Bearer token hasil 1x login agar tahan restart / tidak kena limit login 1x/jam (429)
MAGMA_API_TOKEN=isi-bearer-token-aktif-kamu

# === AI Disaster Assistant (OpenRouter — Model Open-Weight) ===
OPENROUTER_API_KEY=sk-or-v1-isi-api-key-openrouter
OPENROUTER_MODEL=meta/muse-ember-1.1:free
OPENROUTER_SITE_URL=http://localhost:3000
OPENROUTER_SITE_NAME=GeoGuard Indonesia

# === Opsional: Konfigurasi Default Layer WMS GeoServer PVMBG ===
# NEXT_PUBLIC_MAGMA_WMS_LAYER_VOLCANO=stakeholder_pvmbg:nama_layer_krb_gunungapi
# NEXT_PUBLIC_MAGMA_WMS_LAYER_LANDSLIDE=stakeholder_pvmbg:nama_layer_gerakan_tanah
# NEXT_PUBLIC_MAGMA_WMS_LAYER_QUAKE=stakeholder_pvmbg:nama_layer_gempa_tsunami
```

> **Catatan Mendapatkan `MAGMA_API_TOKEN` (1 Kali Saja):**
> Endpoint `/api/login/stakeholder` dibatasi maksimal **1 kali login sukses per jam** per `app_id`, sedangkan Bearer token berlaku sepanjang masa aktif langganan `app_id`. Jika menjalankan di beberapa komputer anggota tim, cukup login 1 kali lalu bagikan `MAGMA_API_TOKEN` secara privat ke `.env.local` masing-masing anggota tim.
>
> **Catatan Khusus Pengguna OpenRouter (`:free`):**
> Pastikan pengaturan *Free endpoints* pada `https://openrouter.ai/settings/privacy` telah diaktifkan agar model gratis tidak mengembalikan error `404`.

### Langkah 3: Jalankan Mode Pengembangan (Development)

```bash
npm run dev
```

*(Skrip `predev` akan otomatis menyalin worker MapLibre ke `public/maplibre/` dan mengekstrak geometri garis pantai Indonesia ke `lib/indonesia-geo.json`.)*

Buka aplikasi di browser: **[http://localhost:3000](http://localhost:3000)**

> **Troubleshooting Jaringan Windows:** Jika terjadi *timeout* 10 detik ke `vsi.esdm.go.id` pada beberapa ISP, jalankan dengan prioritas IPv4:
> ```powershell
> $env:NODE_OPTIONS="--dns-result-order=ipv4first"; npm run dev
> ```

### Langkah 4: Build & Jalankan Mode Produksi

```bash
npx tsc --noEmit
npm run build
npm run start
```

---

## 6. Panduan Deploy ke Vercel (HTTPS)

1. Push repository ke GitHub (pastikan `.env.local` sudah masuk `.gitignore` dan `.env.example` ikut ter-commit).
2. Import repository di dashboard **Vercel** (Framework Preset: **Next.js**).
3. Masuk ke **Project Settings → Environment Variables**, lalu masukkan seluruh variabel dari `.env.local`:
   - `MAGMA_BASE_URL`, `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, dan **`MAGMA_API_TOKEN`** *(wajib diisi agar cold-start serverless tidak memicu login ulang > 1x/jam)*.
   - `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_SITE_URL` *(ganti ke URL HTTPS Vercel)*, `OPENROUTER_SITE_NAME`.
4. Klik **Deploy** dan verifikasi akses HTTPS di domain Vercel.

---

## 7. Keamanan & Hasil Pemindaian Kerentanan Dependensi

Langkah keamanan yang diterapkan:
- Tidak ada *Secret Key*, `MAGMA_API_TOKEN`, atau `OPENROUTER_API_KEY` di dalam kode sumber maupun sisi klien (`browser`).
- Seluruh input query/parameter divalidasi (*regex* ID/kode, rentang koordinat Indonesia, batas panjang pesan AI).
- Konten HTML dari PVMBG (*press release*, gempa bumi, gerakan tanah) melewati sanitasi *allowlist* DOM (`lib/sanitize-html.ts`) untuk mencegah XSS.
- Tidak terdapat fitur unggah berkas atau panel administrasi tanpa autentikasi.

### Hasil `npm audit`
Jalankan perintah berikut sebelum pengumpulan dan tempel hasilnya di bawah ini:

```bash
npm audit --omit=dev
```

```text
<Tempel --omit="dev" audit di hasil npm output pengumpulan sebelum sini>
```

---

## 8. Keterbukaan Penggunaan Asisten AI

Sesuai ketentuan kompetisi:
- **Dalam Pengembangan:** Asisten AI (*Large Language Model*, seperti Gemini) digunakan sebagai alat bantu perancangan arsitektur proxy/cache API MAGMA, penulisan komponen TypeScript/React, *debugging* MapLibre/Leaflet, serta penyusunan dokumentasi. Seluruh kode telah ditinjau, diuji, dan dipahami oleh tim pengembang.
- **Di Dalam Aplikasi (Runtime):** Fitur **AI Disaster Assistant** memanfaatkan model *open-weight* (`meta/muse-ember-1.1:free` melalui OpenRouter, kompatibel dengan Ollama lokal) khusus untuk merangkum data resmi MAGMA dan panduan mitigasi tanpa memprediksi ataupun mengubah status kebencanaan resmi PVMBG.

---

## 9. Struktur Direktori Utama

```text
├── app/
│   ├── api/
│   │   ├── assistant/          # Endpoint RAG AI Disaster Assistant (OpenRouter/Ollama)
│   │   └── magma/              # Server-side proxy & cache untuk seluruh MAGMA Open API v2
│   │       ├── area/           # Provinsi, Kab/Kota, Kecamatan
│   │       ├── cap/            # CAP Atom Feed parser (VEN & VONA)
│   │       ├── dashboard/      # Statistik VAR/VEN/VONA & Rekomendasi Teknis
│   │       ├── earthquakes/    # Kajian Gempa Bumi & Tsunami (list, filter, detail)
│   │       ├── ground-movement/# Tanggapan Gerakan Tanah (list, filter, detail)
│   │       ├── highlights/     # Sorotan Geohazard (/api/v2/home/esdm)
│   │       ├── my-location/    # Evaluasi Zona Aman 4 dimensi (point-in-polygon)
│   │       ├── press-release/  # Laporan Khusus & Klarifikasi Hoaks
│   │       ├── volcanoes/      # Katalog gunung, riwayat VAR, VEN, VONA, CCTV, Helicorder
│   │       └── wms/            # Passthrough GeoServer WMS & daftar workspace
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── AppShell.tsx            # Orchestrator state, polling aman, & layout 3 zona
│   ├── GlobeCanvas.tsx         # Switcher otomatis 3D Globe vs 2D Lite Mode
│   ├── GlobeMap.tsx            # Peta 3D MapLibre GL
│   ├── Map2DLeaflet.tsx        # Peta 2D Leaflet (GPU/CPU Lite Mode)
│   ├── layout/                 # TopBar, SidePanel, DetailInspector, AssistantDrawer, dll.
│   └── panels/                 # Monitoring, HazardLayer, Simulation, SafeZone, News, AI
├── lib/
│   ├── magma-client.ts         # Token manager (limit 1x/jam), cache, queue, IPv4-first
│   ├── magma-types.ts          # Tipe data, normalizer, ekstraktor radius VAR, bounds guard
│   ├── hazard-geometry.ts      # Pewarnaan risiko, 3 cincin konsentris, area tsunami
│   ├── volcano-geometry.ts     # Lingkaran geodesik & kalkulasi zoom
│   ├── simulation-data.ts      # Dataset & evaluator skenario simulasi
│   ├── hazard-icons.ts         # Pemetaan aset ikon GIF (GPU) & SVG (Lite Mode)
│   └── sanitize-html.ts        # Sanitasi HTML resmi PVMBG
├── public/icons/               # Aset ikon kustom (gif & svg)
├── scripts/extract-indonesia.mjs
└── .env.example
```

---

## 10. Tim Pengembang

- **Nama Tim:** `<Isi Nama Tim>`
- **Asal Perguruan Tinggi:** `<Isi Nama Kampus>`
- **Anggota:**
  1. `<Nama Ketua Tim>` (Ketua)
  2. `<Nama Anggota 2>`
  3. `<Nama Anggota 3>`