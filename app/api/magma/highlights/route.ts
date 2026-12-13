import { NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import {
  formatWibTime,
  type MagmaHighlightsResponse,
} from "@/lib/magma-types";


export async function GET() {
  try {
    const raw = await magmaFetch<MagmaHighlightsResponse>("/api/v2/home/esdm", {
      cacheTtlSec: 180,
    });

    const now = new Date();
    return NextResponse.json(
      {
        syncedAt: now.toISOString(),
        syncedAtWib: formatWibTime(now),
        levels: raw.gunung_api?.original ?? [],
        earthquake: raw.gempa_bumi ?? null,
        landslide: raw.gerakan_tanah ?? null,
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
      err instanceof Error ? err.message : "Gagal memuat highlights MAGMA";
    return NextResponse.json({ error: message }, { status });
  }
}