"use client";

/**
 * Membersihkan HTML resmi dari API MAGMA (press-release, gempa, gerakan tanah)
 * sebelum dirender di browser: hanya mempertahankan tag format dasar yang aman.
 */
export function sanitizeMagmaHtml(rawHtml?: string | null): string {
  if (!rawHtml || typeof window === "undefined") return "";

  const allowedTags = new Set([
    "P",
    "BR",
    "STRONG",
    "B",
    "EM",
    "I",
    "U",
    "UL",
    "OL",
    "LI",
    "A",
    "H3",
    "H4",
    "BLOCKQUOTE",
  ]);

  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  const walk = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (
      tag === "SCRIPT" ||
      tag === "STYLE" ||
      tag === "IFRAME" ||
      tag === "OBJECT" ||
      tag === "EMBED"
    ) {
      return null;
    }

    const target: Node = allowedTags.has(tag)
      ? document.createElement(tag.toLowerCase())
      : document.createDocumentFragment();

    if (target instanceof HTMLAnchorElement) {
      const href = el.getAttribute("href") || "";
      if (/^https?:\/\//i.test(href)) {
        target.href = href;
        target.target = "_blank";
        target.rel = "noopener noreferrer";
        target.className = "text-sky-600 underline dark:text-sky-400";
      }
    }

    el.childNodes.forEach((child) => {
      const cleaned = walk(child);
      if (cleaned) target.appendChild(cleaned);
    });

    return target;
  };

  const container = document.createElement("div");
  doc.body.childNodes.forEach((child) => {
    const cleaned = walk(child);
    if (cleaned) container.appendChild(cleaned);
  });

  return container.innerHTML;
}