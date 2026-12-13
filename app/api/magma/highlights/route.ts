import { NextResponse } from "next/server";
import { magmaFetch } from "@/lib/magma-client";
import { getFallbackHighlightsPayload } from "@/lib/magma-fallback";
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
  } catch {
    return NextResponse.json(getFallbackHighlightsPayload(), {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-GeoGuard-Source": "fallback",
      },
    });
  }
}