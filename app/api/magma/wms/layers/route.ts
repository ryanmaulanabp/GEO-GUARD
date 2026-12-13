import { NextResponse } from "next/server";
import { magmaPublicFetch } from "@/lib/magma-client";
import type { MagmaWmsLayersResponse } from "@/lib/magma-types";

export async function GET() {
  const configured = {
    "krb-volcano":
      process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_VOLCANO?.trim() || null,
    landslide:
      process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_LANDSLIDE?.trim() || null,
    "quake-tsunami":
      process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_QUAKE?.trim() || null,
  };

  try {
    const raw = await magmaPublicFetch<MagmaWmsLayersResponse>(
      "/api/public/geohazard/map-layer/layers",
      { cacheTtlSec: 3600 },
    );

    return NextResponse.json(
      {
        workspaces: raw.data?.workspaces ?? [],
        layers: raw.data?.layers ?? [],
        configured,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        workspaces: [],
        layers: [],
        configured,
        fallback: true,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          "X-GeoGuard-Source": "fallback",
        },
      },
    );
  }
}