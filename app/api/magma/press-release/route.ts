import { NextRequest, NextResponse } from "next/server";
import { magmaFetch } from "@/lib/magma-client";
import { getFallbackPressReleasesPayload } from "@/lib/magma-fallback";
import {
  isHoaxPressRelease,
  type LivePressReleaseItem,
  type MagmaPressReleaseListResponse,
} from "@/lib/magma-types";


export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const page = sp.get("page") || "1";
    const limit = sp.get("limit") || "15";
    const search = sp.get("search") || undefined;
    const volcode = sp.get("volcode") || undefined;
    const startDate = sp.get("start_date") || undefined;
    const endDate = sp.get("end_date") || undefined;

    const raw = await magmaFetch<MagmaPressReleaseListResponse>(
      "/api/v2/press-release",
      {
        cacheTtlSec: 300, // 5 menit
        query: {
          page,
          limit,
          search,
          volcode,
          start_date: startDate,
          end_date: endDate,
        },
      },
    );

    const data: LivePressReleaseItem[] = (raw.data ?? []).map((item) => ({
      ...item,
      isHoaxClarification: isHoaxPressRelease(item.title),
    }));

    return NextResponse.json(
      {
        data,
        meta: raw.meta,
        links: raw.links,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch {
    const search = request.nextUrl.searchParams.get("search") || undefined;
    return NextResponse.json(getFallbackPressReleasesPayload(search), {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-GeoGuard-Source": "fallback",
      },
    });
  }
}