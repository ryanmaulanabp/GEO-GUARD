import { NextRequest, NextResponse } from "next/server";
import { magmaPublicRawFetch } from "@/lib/magma-client";

const ALLOWED_WMS_PARAMS = [
  "service",
  "request",
  "layers",
  "styles",
  "format",
  "transparent",
  "version",
  "tiled",
  "width",
  "height",
  "srs",
  "crs",
  "bbox",
  "query_layers",
  "info_format",
  "x",
  "y",
  "i",
  "j",
  "layer",
] as const;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const layers = sp.get("layers") || sp.get("layer") || "";

    if (!layers || !/^[a-zA-Z0-9_:,.-]+$/.test(layers)) {
      return NextResponse.json(
        { error: "Parameter WMS layers tidak valid atau kosong." },
        { status: 400 },
      );
    }

    const query: Record<string, string> = {
      service: sp.get("service") || "WMS",
      request: sp.get("request") || "GetMap",
      version: sp.get("version") || "1.1.1",
      tiled: sp.get("tiled") || "true",
      srs: sp.get("srs") || "EPSG:3857",
      format: sp.get("format") || "image/png",
      transparent: sp.get("transparent") || "true",
      styles: sp.get("styles") ?? "",
      width: sp.get("width") || "256",
      height: sp.get("height") || "256",
    };

    for (const key of ALLOWED_WMS_PARAMS) {
      const val = sp.get(key);
      if (val !== null) query[key] = val;
    }

    const upstream = await magmaPublicRawFetch(
      "/api/public/geohazard/map-layer/wms",
      query,
      "image/png,application/json,*/*",
    );

    if (upstream.status >= 400) {
      return new NextResponse(null, { status: upstream.status });
    }

    return new NextResponse(upstream.buffer, {
      status: 200,
      headers: {
        "Content-Type": upstream.contentType,
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memuat tile WMS PVMBG";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}