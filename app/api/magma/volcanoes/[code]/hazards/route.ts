import { NextRequest, NextResponse } from "next/server";
import { MagmaApiError, magmaFetch } from "@/lib/magma-client";
import type {
  MagmaHelicorderItem,
  MagmaOffsetListResponse,
  MagmaVenItem,
  MagmaVisualItem,
  MagmaVonaItem,
} from "@/lib/magma-types";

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

    // Mode render full-size Helicorder on-demand (jangan cache terlalu lama)
    const helicorderScnl = sp.get("helicorder_scnl")?.trim();
    if (helicorderScnl) {
      if (!/^[A-Z0-9_.-]{3,40}$/i.test(helicorderScnl)) {
        return NextResponse.json(
          { error: "Parameter SCNL helicorder tidak valid." },
          { status: 400 },
        );
      }
      const rendered = await magmaFetch<{
        success: boolean;
        data: MagmaHelicorderItem;
      }>(`/api/v2/volcano/helicorder/${encodeURIComponent(helicorderScnl)}/detail`, {
        cacheTtlSec: 60,
      });
      return NextResponse.json(rendered.data, {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      });
    }

    // Mode detail Visual by ID (mis. KRA:LV93:CCTV:0)
    const visualId = sp.get("visual_id")?.trim();
    if (visualId) {
      if (!/^[A-Z0-9:._-]{3,60}$/i.test(visualId)) {
        return NextResponse.json(
          { error: "Parameter visual_id tidak valid." },
          { status: 400 },
        );
      }
      const detail = await magmaFetch<{
        success: boolean;
        data: MagmaVisualItem;
      }>(`/api/v2/volcano/visual/${encodeURIComponent(visualId)}/detail`, {
        cacheTtlSec: 90,
      });
      return NextResponse.json(detail.data, {
        headers: {
          "Cache-Control": "public, s-maxage=90, stale-while-revalidate=180",
        },
      });
    }

    // Fetch paralel VEN, VONA, Visual CCTV, dan Helicorder untuk gunung terpilih
    const [venRes, vonaRes, visualRes, helicorderRes] =
      await Promise.allSettled([
        magmaFetch<{ data: MagmaVenItem[] }>("/api/v2/volcano/ven/filter", {
          cacheTtlSec: 120,
          query: { code: cleanCode, page: 1 },
        }),
        magmaFetch<{ data: MagmaVonaItem[] }>("/api/v2/volcano/vona/filter", {
          cacheTtlSec: 120,
          query: { code: cleanCode, page: 1 },
        }),
        magmaFetch<MagmaOffsetListResponse<MagmaVisualItem>>(
          "/api/v2/volcano/visual",
          {
            cacheTtlSec: 120,
            query: { volcano_code: cleanCode, page: 0, size: 10 },
          },
        ),
        magmaFetch<MagmaOffsetListResponse<MagmaHelicorderItem>>(
          "/api/v2/volcano/helicorder",
          {
            cacheTtlSec: 120,
            query: { volcano_code: cleanCode, page: 0, size: 10 },
          },
        ),
      ]);

    return NextResponse.json(
      {
        code: cleanCode,
        ven:
          venRes.status === "fulfilled"
            ? (venRes.value.data ?? []).slice(0, 8)
            : [],
        vona:
          vonaRes.status === "fulfilled"
            ? (vonaRes.value.data ?? []).slice(0, 8)
            : [],
        visual:
          visualRes.status === "fulfilled"
            ? (visualRes.value.data?.data ?? [])
            : [],
        helicorder:
          helicorderRes.status === "fulfilled"
            ? (helicorderRes.value.data?.data ?? [])
            : [],
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=240",
        },
      },
    );
  } catch (err) {
    const status = err instanceof MagmaApiError ? err.status : 500;
    const message =
      err instanceof Error
        ? err.message
        : "Gagal memuat detail VEN/VONA/Visual/Seismik gunung api";
    return NextResponse.json({ error: message }, { status });
  }
}