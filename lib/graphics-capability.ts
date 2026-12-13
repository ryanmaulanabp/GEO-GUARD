export type PerfMode = "full" | "lite";

export interface GraphicsCapability {
  webglSupported: boolean;
  hardwareAccelerated: boolean;
  perfMode: PerfMode;
  renderer: string;
  reason: string | null;
}

const SOFTWARE_RENDERER_PATTERN =
  /swiftshader|basic render driver|llvmpipe|software|warp|swangle|mesa offscreen|angle.*cpu/i;

function releaseContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null,
) {
  try {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // Abaikan jika browser tidak mendukung extension lose_context
  }
}

export function detectGraphicsCapability(): GraphicsCapability {
  if (typeof window === "undefined") {
    return {
      webglSupported: true,
      hardwareAccelerated: true,
      perfMode: "full",
      renderer: "ssr",
      reason: null,
    };
  }

  try {
    const canvas = document.createElement("canvas");

    // 1. Cek apakah WebGL ada sama sekali
    const anyGl = (canvas.getContext("webgl2") ||
      canvas.getContext("webgl")) as
      | WebGLRenderingContext
      | WebGL2RenderingContext
      | null;

    if (!anyGl) {
      return {
        webglSupported: false,
        hardwareAccelerated: false,
        perfMode: "lite",
        renderer: "unavailable",
        reason: "WebGL tidak tersedia di browser ini.",
      };
    }

    // Ambil nama renderer jika diizinkan browser
    let renderer = "unknown";
    const debugInfo = anyGl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      renderer = String(
        anyGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || "unknown",
      );
    }
    releaseContext(anyGl);

    // 2. Cek apakah GPU terakselerasi hardware (standar WebGL)
    const testCanvas = document.createElement("canvas");
    const hwGl = (testCanvas.getContext("webgl2", {
      failIfMajorPerformanceCaveat: true,
    }) ||
      testCanvas.getContext("webgl", {
        failIfMajorPerformanceCaveat: true,
      })) as WebGLRenderingContext | WebGL2RenderingContext | null;

    const passedCaveatCheck = Boolean(hwGl);
    releaseContext(hwGl);

    const isSoftwareString = SOFTWARE_RENDERER_PATTERN.test(renderer);
    const hardwareAccelerated = passedCaveatCheck && !isSoftwareString;

    if (!hardwareAccelerated) {
      return {
        webglSupported: true,
        hardwareAccelerated: false,
        perfMode: "lite",
        renderer,
        reason:
          "Akselerasi grafis (GPU) browser nonaktif. Mode 2D & tampilan ringan diaktifkan otomatis.",
      };
    }

    return {
      webglSupported: true,
      hardwareAccelerated: true,
      perfMode: "full",
      renderer,
      reason: null,
    };
  } catch {
    return {
      webglSupported: false,
      hardwareAccelerated: false,
      perfMode: "lite",
      renderer: "error",
      reason: "Gagal mendeteksi akselerasi GPU. Beralih ke Mode Ringan.",
    };
  }
}