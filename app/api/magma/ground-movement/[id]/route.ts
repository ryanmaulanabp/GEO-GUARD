import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import type { MagmaGroundMovementDetailResponse } from "@/lib/magma-types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const cleanId = id.trim();

    if (!/^[a-z0-9-]{8,64}$/i.test(cleanId)) {
      return NextResponse.json(
        { error: "ID laporan gerakan tanah tidak valid." },
        { status: 400 },
      );
    }

    // Cache 10 menit karena setiap hit menaikkan counter view di server MAGMA
    const raw = await magmaFetch<MagmaGroundMovementDetailResponse>(
      `/api/v2/ground-movement/${encodeURIComponent(cleanId)}`,
      { cacheTtlSec: 600 },
    );

    return NextResponse.json(raw.data, {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      },
    });
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error
        ? err.message
        : "Gagal memuat detail tanggapan gerakan tanah";
    return NextResponse.json({ error: message }, { status });
  }
}