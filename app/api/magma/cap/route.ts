import { NextResponse } from "next/server";
import { magmaPublicRawFetch } from "@/lib/magma-client";
import { getFallbackCapFeedPayload } from "@/lib/magma-fallback";
import { formatWibTime, type CapFeedEntry } from "@/lib/magma-types";

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? decodeXmlEntities(m[1]) : "";
}

function parseCapAtomFeed(xml: string): {
  updated: string;
  entries: CapFeedEntry[];
} {
  const feedUpdated = extractTag(xml, "updated");
  const entryMatches = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi);
  const entries: CapFeedEntry[] = [];

  for (const match of entryMatches) {
    const block = match[1];
    const id = extractTag(block, "id");
    const linkMatch = block.match(/<link[^>]+href="([^"]+)"/i);
    const kind: CapFeedEntry["kind"] = id.includes(":ven:")
      ? "ven"
      : id.includes(":vona:")
        ? "vona"
        : "unknown";

    entries.push({
      id,
      kind,
      title: extractTag(block, "title"),
      updated: extractTag(block, "updated"),
      summary: extractTag(block, "summary"),
      link: linkMatch ? decodeXmlEntities(linkMatch[1]) : "",
    });
  }

  return { updated: feedUpdated, entries };
}

export async function GET() {
  try {
    const raw = await magmaPublicRawFetch(
      "/api/public/cap/feed",
      undefined,
      "application/atom+xml,application/xml,text/xml",
    );

    if (raw.status >= 400) {
      return NextResponse.json(
        { error: `CAP Feed MAGMA error (${raw.status})` },
        { status: raw.status },
      );
    }

    const xmlText = new TextDecoder("utf-8").decode(raw.buffer);
    const parsed = parseCapAtomFeed(xmlText);
    const now = new Date();

    return NextResponse.json(
      {
        syncedAt: now.toISOString(),
        syncedAtWib: formatWibTime(now),
        feedUpdated: parsed.updated,
        entries: parsed.entries.slice(0, 20),
        attribution: "Sumber: MAGMA Indonesia, PVMBG",
        disclaimer:
          "Aplikasi ini bukan merupakan kanal peringatan resmi PVMBG / Badan Geologi.",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=45, stale-while-revalidate=90",
        },
      },
    );
  } catch {
    return NextResponse.json(getFallbackCapFeedPayload(), {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-GeoGuard-Source": "fallback",
      },
    });
  }
}