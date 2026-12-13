export type IconFormat = "gif" | "svg";

/** GPU (normal) pakai GIF animasi, CPU (Lite Mode) pakai SVG statis */
export function getIconFormat(isLiteMode: boolean): IconFormat {
  return isLiteMode ? "svg" : "gif";
}

export function getVolcanoIconPath(
  status: number,
  format: IconFormat,
  isErupting = false,
): string {
  const level = Math.max(1, Math.min(4, Math.round(status))) as 1 | 2 | 3 | 4;

  if (isErupting) {
    return `/icons/${format}/volcano/volcano-level-${level}-erupting.${format}`;
  }

  const stateName: Record<1 | 2 | 3 | 4, string> = {
    1: "normal",
    2: "waspada",
    3: "siaga",
    4: "awas",
  };

  return `/icons/${format}/volcano/volcano-level-${level}-${stateName[level]}.${format}`;
}

export function getUserLocationIconPath(format: IconFormat): string {
  return `/icons/${format}/status/user-location.${format}`;
}

export function getZoneStatusIconPath(
  zone: "safe" | "advisory" | "hazard",
  format: IconFormat,
): string {
  return `/icons/${format}/status/${zone}-zone.${format}`;
}

export function getEarthquakeIconPath(
  magnitude: number,
  format: IconFormat,
): string {
  const severity =
    magnitude >= 7
      ? "major"
      : magnitude >= 6
        ? "strong"
        : magnitude >= 5
          ? "moderate"
          : "minor";
  return `/icons/${format}/earthquake/earthquake-${severity}.${format}`;
}

export function getLandslideIconPath(
  severity: "low" | "medium" | "high" | "event",
  format: IconFormat,
): string {
  return `/icons/${format}/landslide/landslide-${severity}.${format}`;
}

export function getTsunamiIconPath(
  level: "none" | "advisory" | "warning",
  format: IconFormat,
): string {
  return `/icons/${format}/tsunami/tsunami-${level}.${format}`;
}

export function getVonaIconPath(
  color: "green" | "yellow" | "orange" | "red",
  format: IconFormat,
): string {
  return `/icons/${format}/vona/vona-${color}.${format}`;
}