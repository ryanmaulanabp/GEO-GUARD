import { NextRequest, NextResponse } from "next/server";
import { magmaFetch } from "@/lib/magma-client";
import { getFallbackGroundMovementsPayload } from "@/lib/magma-fallback";
import {
  formatWibTime,
  normalizeGroundMovementItem,
  type LiveGroundMovementsPayload,
  type MagmaGroundMovementListResponse,
} from "@/lib/magma-types";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const page = sp.get("page") || "1";
    const search = sp.get("search")?.trim() || undefined;
    const startDate = sp.get("start_date")?.trim() || undefined;
    const endDate = sp.get("end_date")?.trim() || undefined;
    const provinceId = sp.get("province_id")?.trim() || undefined;
    const cityId = sp.get("city_id")?.trim() || undefined;

    const hasFilter = Boolean(
      search || startDate || endDate || provinceId || cityId,
    );

    const raw = await magmaFetch<MagmaGroundMovementListResponse>(
      hasFilter ? "/api/v2/ground-movement/filter" : "/api/v2/ground-movement",
      {
        cacheTtlSec: 300,
        query: hasFilter
          ? {
              start_date: startDate,
              end_date: endDate,
              search,
              province_id: provinceId,
              city_id: cityId,
              page,
            }
          : { page },
      },
    );

    const data = (raw.data ?? []).map(normalizeGroundMovementItem);
    const now = new Date();

    const payload: LiveGroundMovementsPayload = {
      syncedAt: now.toISOString(),
      syncedAtWib: formatWibTime(now),
      data,
      meta: raw.meta,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch {
    return NextResponse.json(getFallbackGroundMovementsPayload(), {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-GeoGuard-Source": "fallback",
      },
    });
  }
}