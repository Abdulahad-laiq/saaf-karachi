export type HeatLevel = {
  key: "normal" | "caution" | "extreme-caution" | "danger" | "extreme-danger";
  label: string;
  advice: string;
  className: string;
  warn: boolean;
};

// Rounded from the US National Weather Service heat index table.
export function heatLevel(feelsLike: number): HeatLevel {
  if (feelsLike >= 52)
    return { key: "extreme-danger", label: "Extreme danger", advice: "Stay indoors. Heatstroke is highly likely.", className: "bg-[#7a1020] text-white", warn: true };
  if (feelsLike >= 39)
    return { key: "danger", label: "Danger", advice: "Limit time outside and rest in the shade.", className: "bg-[#c8372d] text-white", warn: true };
  if (feelsLike >= 32)
    return { key: "extreme-caution", label: "Extreme caution", advice: "Drink water often and take shade breaks.", className: "bg-sun text-navy", warn: true };
  if (feelsLike >= 27)
    return { key: "caution", label: "Caution", advice: "Carry water if you are out for long.", className: "bg-[#fff0c2] text-navy", warn: false };
  return { key: "normal", label: "No heat warning", advice: "Good weather for a clean-up.", className: "bg-[#d9efe2] text-navy", warn: false };
}

export type HeatReading = { now: number; peak: number; time: string };

export const SIMULATED: Omit<HeatReading, "time"> = { now: 44, peak: 47 };

/** The calendar day in Karachi, so "peak today" is never read from an older day. */
const karachiDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
export const isFromToday = (r: HeatReading) => karachiDay(new Date(r.time)) === karachiDay(new Date());

export async function fetchHeat(): Promise<HeatReading> {
  const url =
    "https://api.open-meteo.com/v1/forecast?latitude=24.86&longitude=67.01" +
    "&current=apparent_temperature&daily=apparent_temperature_max&forecast_days=1&timezone=Asia%2FKarachi";
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error("Weather service unavailable");
  const data = await res.json();
  const now = data?.current?.apparent_temperature;
  const peak = data?.daily?.apparent_temperature_max?.[0];
  if (typeof now !== "number" || typeof peak !== "number") throw new Error("Unexpected weather data");
  return { now: Math.round(now), peak: Math.round(peak), time: new Date().toISOString() };
}
