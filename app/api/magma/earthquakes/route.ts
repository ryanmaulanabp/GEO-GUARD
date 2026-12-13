import { NextRequest, NextResponse } from "next/server";
import { magmaFetch } from "@/lib/magma-client";
import { getFallbackEarthquakesPayload } from "@/lib/magma-fallback";
import {
  formatWibTime,
  normalizeEarthquakeItem,
  type LiveEarthquakesPayload,
  type MagmaEarthquakeListResponse,
} from "@/lib/magma-types";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const page = sp.get("page") || "1";
    const search = sp.get("search")?.trim() || undefined;
    const startDate = sp.get("start_date")?.trim() || undefined;
    const endDate = sp.get("end_date")?.trim() || undefined;

    const hasFilter = Boolean(search || startDate || endDate);

    const raw = await magmaFetch<MagmaEarthquakeListResponse>(
      hasFilter
        ? "/api/v2/earthquake-tsunami/filter"
        : "/api/v2/earthquake-tsunami",
      {
        cacheTtlSec: 180,
        query: hasFilter
          ? { start_date: startDate, end_date: endDate, search, page }
          : { page },
      },
    );

    const data = (raw.data ?? [])
      .map(normalizeEarthquakeItem)
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));

    const now = new Date();
    const payload: LiveEarthquakesPayload = {
      syncedAt: now.toISOString(),
      syncedAtWib: formatWibTime(now),
      data,
      meta: raw.meta,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
      },
    });
  } catch {
    return NextResponse.json(getFallbackEarthquakesPayload(), {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-GeoGuard-Source": "fallback",
      },
    });
  }
}