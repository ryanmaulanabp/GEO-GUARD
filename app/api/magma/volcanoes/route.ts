import { NextResponse } from "next/server";
import { magmaFetch } from "@/lib/magma-client";
import { getFallbackVolcanoesPayload } from "@/lib/magma-fallback";
import {
  extractRecommendedRadiusKm,
  formatWibTime,
  normalizeVarItem,
  type LiveVolcanoItem,
  type LiveVolcanoesPayload,
  type MagmaVarItem,
  type MagmaVolcanoListItem,
} from "@/lib/magma-types";


export async function GET() {
  try {
    const [volcanoList, varList] = await Promise.all([
      magmaFetch<MagmaVolcanoListItem[]>("/api/v2/volcano/list", {
        cacheTtlSec: 300, // 5 menit
      }),
      magmaFetch<MagmaVarItem[]>("/api/v2/volcano/var", {
        cacheTtlSec: 180, // 3 menit
      }).catch(() => [] as MagmaVarItem[]),
    ]);

    const varByCode = new Map<string, MagmaVarItem>();
    for (const item of varList) {
      if (item.gunung_api?.code) {
        varByCode.set(item.gunung_api.code.toUpperCase(), item);
      }
    }

    const summary = { level1: 0, level2: 0, level3: 0, level4: 0 };

    const volcanoes: LiveVolcanoItem[] = volcanoList
      .map((v) => {
        const code = v.ga_code.toUpperCase();
        const rawVar = varByCode.get(code);
        const latestVar = rawVar ? normalizeVarItem(rawVar) : null;
        const status = Number(v.ga_status) || 1;

        if (status === 4) summary.level4 += 1;
        else if (status === 3) summary.level3 += 1;
        else if (status === 2) summary.level2 += 1;
        else summary.level1 += 1;

        const { radiusKm, extracted } = extractRecommendedRadiusKm(
          latestVar?.recommendation,
          status,
        );

        return {
          code,
          smithsonianId: v.smithsonian_id ?? null,
          name: v.ga_nama_gapi,
          regency: v.ga_kab_gapi || v.ga_koter_gapi || "-",
          province: v.ga_prov_gapi || "Indonesia",
          elevation: Number(v.ga_elev_gapi) || 0,
          lat: Number(v.ga_lat_gapi),
          lng: Number(v.ga_lon_gapi),
          status,
          hasVona: Boolean(v.has_vona),
          statusSince: v.since?.date || null,
          timezone: v.since?.timezone || "Asia/Jakarta",
          radiusKm,
          radiusExtracted: extracted,
          latestVar,
        };
      })
      .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng))
      // Urutkan dari status tertinggi (Awas -> Normal), lalu alfabet
      .sort((a, b) => b.status - a.status || a.name.localeCompare(b.name));

    const now = new Date();
    const payload: LiveVolcanoesPayload = {
      syncedAt: now.toISOString(),
      syncedAtWib: formatWibTime(now),
      total: volcanoes.length,
      summary,
      volcanoes,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json(getFallbackVolcanoesPayload(), {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-GeoGuard-Source": "fallback",
      },
    });
  }
}