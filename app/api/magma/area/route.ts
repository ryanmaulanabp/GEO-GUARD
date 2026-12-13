import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import type { MagmaAreaItem } from "@/lib/magma-types";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const provinceId = sp.get("province_id")?.trim();
    const cityId = sp.get("city_id")?.trim();

    let endpoint = "/api/v2/area/provinces";
    if (cityId) {
      if (!/^\d{2,10}$/.test(cityId)) {
        return NextResponse.json(
          { error: "city_id tidak valid." },
          { status: 400 },
        );
      }
      endpoint = `/api/v2/area/cities/${encodeURIComponent(cityId)}/districts`;
    } else if (provinceId) {
      if (!/^\d{2,6}$/.test(provinceId)) {
        return NextResponse.json(
          { error: "province_id tidak valid." },
          { status: 400 },
        );
      }
      endpoint = `/api/v2/area/provinces/${encodeURIComponent(provinceId)}/cities`;
    }

    // Data referensi wilayah administratif jarang berubah (cache 6 jam)
    const raw = await magmaFetch<{ success: boolean; data: MagmaAreaItem[] }>(
      endpoint,
      { cacheTtlSec: 6 * 60 * 60 },
    );

    return NextResponse.json(
      { data: raw.data ?? [] },
      {
        headers: {
          "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=43200",
        },
      },
    );
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Gagal memuat data wilayah MAGMA";
    return NextResponse.json({ error: message }, { status });
  }
}