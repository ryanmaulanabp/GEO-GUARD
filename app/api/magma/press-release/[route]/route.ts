import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import { getFallbackPressReleaseDetail } from "@/lib/magma-fallback";
import type { MagmaPressReleaseDetailResponse } from "@/lib/magma-types";


export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ route: string }> },
) {
  try {
    const { route } = await context.params;
    const slug = route.trim();

    if (!/^[a-z0-9-]+$/i.test(slug)) {
      return NextResponse.json(
        { error: "Slug laporan tidak valid." },
        { status: 400 },
      );
    }

    const raw = await magmaFetch<MagmaPressReleaseDetailResponse>(
      `/api/v2/press-release/${encodeURIComponent(slug)}`,
      {
        cacheTtlSec: 600, // 10 menit (juga mencegah hit counter membengkak)
      },
    );

    return NextResponse.json(raw.data, {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      },
    });
  } catch (err) {
    const { route } = await context.params;
    const fallbackDetail = getFallbackPressReleaseDetail(route);
    if (fallbackDetail) {
      return NextResponse.json(fallbackDetail, {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
          "X-GeoGuard-Source": "fallback",
        },
      });
    }
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error
        ? err.message
        : "Gagal memuat detail laporan khusus PVMBG";
    return NextResponse.json({ error: message }, { status });
  }
}