import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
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
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Gagal memuat laporan khusus PVMBG";
    return NextResponse.json({ error: message }, { status });
  }
}