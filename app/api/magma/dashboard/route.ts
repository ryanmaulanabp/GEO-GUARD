import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import {
  formatWibTime,
  type MagmaDashboardRektek,
  type MagmaDashboardStatistics,
  type MagmaVenItem,
  type MagmaVonaItem,
} from "@/lib/magma-types";

export async function GET(request: NextRequest) {
  try {
    const rawPeriod = Number.parseInt(
      request.nextUrl.searchParams.get("period") || "1",
      10,
    );
    const period = Number.isFinite(rawPeriod)
      ? Math.max(1, Math.min(30, rawPeriod))
      : 1;

    const [statsRes, rektekRes, latestVenRes, latestVonaRes] =
      await Promise.allSettled([
        magmaFetch<MagmaDashboardStatistics>(
          "/api/v2/geohazard-dashboard/statistics",
          { cacheTtlSec: 300, query: { period } },
        ),
        magmaFetch<MagmaDashboardRektek>("/api/v2/geohazard-dashboard/rektek", {
          cacheTtlSec: 300,
        }),
        magmaFetch<{ success: boolean; data: MagmaVenItem }>(
          "/api/v2/volcano/ven/latest",
          { cacheTtlSec: 120 },
        ),
        magmaFetch<{ success: boolean; data: MagmaVonaItem }>(
          "/api/v2/volcano/vona/latest",
          { cacheTtlSec: 120 },
        ),
      ]);

    const now = new Date();
    return NextResponse.json(
      {
        syncedAt: now.toISOString(),
        syncedAtWib: formatWibTime(now),
        periodDays: period,
        statistics: statsRes.status === "fulfilled" ? statsRes.value : null,
        rektek: rektekRes.status === "fulfilled" ? rektekRes.value : null,
        latestVen:
          latestVenRes.status === "fulfilled" ? latestVenRes.value.data : null,
        latestVona:
          latestVonaRes.status === "fulfilled"
            ? latestVonaRes.value.data
            : null,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
        },
      },
    );
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error
        ? err.message
        : "Gagal memuat ringkasan Geohazard Dashboard MAGMA";
    return NextResponse.json({ error: message }, { status });
  }
}