import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import {
  normalizeEarthquakeItem,
  type MagmaEarthquakeDetailResponse,
} from "@/lib/magma-types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const cleanId = id.trim();

    if (!/^[a-z0-9-]{8,64}$/i.test(cleanId)) {
      return NextResponse.json(
        { error: "ID kejadian gempa bumi tidak valid." },
        { status: 400 },
      );
    }

    const raw = await magmaFetch<MagmaEarthquakeDetailResponse>(
      `/api/v2/earthquake-tsunami/${encodeURIComponent(cleanId)}`,
      { cacheTtlSec: 600 },
    );

    return NextResponse.json(normalizeEarthquakeItem(raw.data), {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      },
    });
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error
        ? err.message
        : "Gagal memuat detail kajian gempa bumi";
    return NextResponse.json({ error: message }, { status });
  }
}