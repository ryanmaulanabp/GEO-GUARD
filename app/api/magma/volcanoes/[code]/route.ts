import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import {
  extractRecommendedRadiusKm,
  normalizeVarItem,
  type MagmaVarItem,
} from "@/lib/magma-types";


interface VarPaginatedResponse {
  data: MagmaVarItem[];
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
  // Format flat pagination untuk /api/v2/volcano/var/filter
  current_page?: number;
  last_page?: number;
  per_page?: number;
  total?: number;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const cleanCode = code.trim().toUpperCase();

    if (!/^[A-Z0-9_-]{2,10}$/.test(cleanCode)) {
      return NextResponse.json(
        { error: "Kode gunung api tidak valid." },
        { status: 400 },
      );
    }

    const sp = request.nextUrl.searchParams;
    const page = sp.get("page") || "1";
    const startDate = sp.get("start_date") || undefined;
    const endDate = sp.get("end_date") || undefined;

    const raw =
      startDate || endDate
        ? await magmaFetch<VarPaginatedResponse>("/api/v2/volcano/var/filter", {
            cacheTtlSec: 180,
            query: {
              code: cleanCode,
              start_date: startDate,
              end_date: endDate,
              page,
            },
          })
        : await magmaFetch<VarPaginatedResponse>(
            `/api/v2/volcano/var/${encodeURIComponent(cleanCode)}`,
            {
              cacheTtlSec: 180,
              query: { page },
            },
          );

    const reports = (raw.data ?? []).map((item) => {
      const status = Number(item.gunung_api?.status) || 1;
      const report = normalizeVarItem(item);
      const { radiusKm } = extractRecommendedRadiusKm(
        report.recommendation,
        status,
      );
      return {
        status,
        radiusKm,
        ...report,
      };
    });

    const pagination = {
      currentPage: raw.meta?.current_page ?? raw.current_page ?? 1,
      lastPage: raw.meta?.last_page ?? raw.last_page ?? 1,
      perPage: raw.meta?.per_page ?? raw.per_page ?? reports.length,
      total: raw.meta?.total ?? raw.total ?? reports.length,
    };

    return NextResponse.json(
      {
        code: cleanCode,
        volcano: raw.data?.[0]?.gunung_api ?? null,
        reports,
        pagination,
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
        : "Gagal memuat riwayat aktivitas gunung api";
    return NextResponse.json({ error: message }, { status });
  }
}