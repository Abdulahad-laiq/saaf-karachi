import points from "./cool-points.json";
import type { Report } from "./types";

export type LatLng = { lat: number; lng: number };
export type CoolPoint = LatLng & { id: string; name: string; type: "water" | "shade" };

export const KARACHI: LatLng = { lat: 24.905, lng: 67.06 };
export const COOL_POINTS = points as CoolPoint[];
export const COOL_COUNTS = {
  water: COOL_POINTS.filter((c) => c.type === "water").length,
  shade: COOL_POINTS.filter((c) => c.type === "shade").length,
};
// Water points and shade points are numbered separately, so the map and the lists match.
export const COOL_NUMBERS: Record<string, number> = {};
for (const type of ["water", "shade"] as const)
  COOL_POINTS.filter((c) => c.type === type).forEach((c, i) => (COOL_NUMBERS[c.id] = i + 1));
export const URGENT_METRES = 300;

// Approximate neighbourhood centres, from OpenStreetMap place data.
const AREAS: [string, number, number][] = [
  ["Bahria Town", 25.0478, 67.319],
  ["Baldia", 24.9188, 66.9614],
  ["Bin Qasim", 24.8558, 67.2642],
  ["Clifton", 24.8191, 67.0262],
  ["Defence (DHA)", 24.805, 67.063],
  ["Federal B Area", 24.9325, 67.0706],
  ["Garden", 24.882, 67.0309],
  ["Gulistan-e-Jauhar", 24.9218, 67.1308],
  ["Gulshan-e-Iqbal", 24.915, 67.092],
  ["Gulshan-e-Maymar", 25.0223, 67.1345],
  ["Jamshed Town", 24.8768, 67.0462],
  ["Keamari", 24.8219, 66.984],
  ["Korangi", 24.8268, 67.1298],
  ["Landhi", 24.8409, 67.1938],
  ["Liaquatabad", 24.9041, 67.0533],
  ["Lyari", 24.8644, 66.9983],
  ["Malir", 24.8959, 67.1969],
  ["Naya Nazimabad", 24.976, 67.0242],
  ["Nazimabad", 24.9067, 67.0307],
  ["New Karachi", 24.9914, 67.0625],
  ["North Karachi", 24.9695, 67.0515],
  ["North Nazimabad", 24.9425, 67.0477],
  ["Orangi", 24.9461, 67.0029],
  ["PECHS", 24.8691, 67.0594],
  ["Saddar", 24.8596, 67.0308],
  ["Scheme 33", 24.9729, 67.1275],
  ["Shah Faisal", 24.8811, 67.1452],
  ["SITE", 24.9037, 66.9893],
  ["Surjani Town", 25.0254, 67.0649],
];
export const AREA_NAMES = AREAS.map(([name]) => name);

/** Straight-line distance in metres. */
export function distance(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export const formatDistance = (m: number) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;

export const inKarachi = (p: LatLng) =>
  p.lat >= 24.6 && p.lat <= 25.5 && p.lng >= 66.5 && p.lng <= 67.7;

export function nearestArea(p: LatLng) {
  let best = AREAS[0];
  for (const a of AREAS) {
    if (distance(p, { lat: a[1], lng: a[2] }) < distance(p, { lat: best[1], lng: best[2] })) best = a;
  }
  return best[0];
}

export function areaCentre(name: string): LatLng | null {
  const a = AREAS.find(([n]) => n === name);
  return a ? { lat: a[1], lng: a[2] } : null;
}

export const nearestCoolPoints = (p: LatLng, type?: CoolPoint["type"]) =>
  COOL_POINTS.filter((c) => !type || c.type === type)
    .map((c) => ({ ...c, metres: distance(p, c) }))
    .sort((a, b) => a.metres - b.metres);

/** An uncleaned pile this close to water or shade spoils a place people need in the heat. */
export function urgentPoint(r: Report) {
  if (r.status === "cleaned") return null;
  const nearest = nearestCoolPoints(r)[0];
  return nearest && nearest.metres <= URGENT_METRES ? nearest : null;
}
