import { NextResponse } from "next/server";
import { MagmaApiError, magmaPublicFetch } from "@/lib/magma-client";
import type { MagmaWmsLayersResponse } from "@/lib/magma-types";

export async function GET() {
  try {
    const raw = await magmaPublicFetch<MagmaWmsLayersResponse>(
      "/api/public/geohazard/map-layer/layers",
      { cacheTtlSec: 3600 },
    );

    return NextResponse.json(
      {
        workspaces: raw.data?.workspaces ?? [],
        layers: raw.data?.layers ?? [],
        configured: {
          "krb-volcano":
            process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_VOLCANO?.trim() || null,
          landslide:
            process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_LANDSLIDE?.trim() || null,
          "quake-tsunami":
            process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_QUAKE?.trim() || null,
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Gagal memuat daftar layer WMS";
    return NextResponse.json({ error: message }, { status });
  }
}