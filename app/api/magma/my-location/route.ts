import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaPublicFetch } from "@/lib/magma-client";
import { formatWibTime, type MagmaMyLocationResponse } from "@/lib/magma-types";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const lat = Number.parseFloat(sp.get("lat") || "");
    const lng = Number.parseFloat(sp.get("lng") || "");

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -11.5 ||
      lat > 6.5 ||
      lng < 94.5 ||
      lng > 141.5
    ) {
      return NextResponse.json(
        {
          error:
            "Koordinat harus berada di dalam wilayah Indonesia (lat -11.5..6.5, lng 94.5..141.5).",
        },
        { status: 400 },
      );
    }

    // Pembulatan 4 desimal (~11 m) meningkatkan rasio cache hit tanpa mengurangi akurasi zonasi
    const latFixed = lat.toFixed(4);
    const lngFixed = lng.toFixed(4);

    const raw = await magmaPublicFetch<MagmaMyLocationResponse>(
      "/api/public/geohazard/my-location",
      {
        cacheTtlSec: 600,
        query: { lat: latFixed, lng: lngFixed },
      },
    );

    const now = new Date();
    return NextResponse.json(
      {
        syncedAt: now.toISOString(),
        syncedAtWib: formatWibTime(now),
        lat: Number(latFixed),
        lng: Number(lngFixed),
        data: raw.data,
        attribution: "Sumber: MAGMA Indonesia, PVMBG",
        disclaimer:
          "Aplikasi ini bukan merupakan kanal peringatan resmi PVMBG / Badan Geologi.",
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
      err instanceof Error
        ? err.message
        : "Gagal mengevaluasi zona bahaya lokasi dari MAGMA";
    return NextResponse.json({ error: message }, { status });
  }
}