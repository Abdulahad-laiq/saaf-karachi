"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { fetchHeat, heatLevel, isFromToday, SIMULATED, type HeatReading } from "@/lib/heat";

type Heat = {
  reading: HeatReading | null;
  stale: boolean;
  failed: boolean;
  simulated: boolean;
  setSimulated: (on: boolean) => void;
};
const HeatContext = createContext<Heat | null>(null);
const CACHE = "saaf-heat";

function readCache(): HeatReading | null {
  try {
    const r = JSON.parse(localStorage.getItem(CACHE) ?? "null");
    return typeof r?.now === "number" && typeof r?.peak === "number" && isFromToday(r) ? r : null;
  } catch {
    return null;
  }
}

export function useHeat() {
  const heat = useContext(HeatContext);
  if (!heat) throw new Error("useHeat needs HeatProvider");
  return heat;
}

export function HeatProvider({ children }: { children: React.ReactNode }) {
  const [live, setLive] = useState<HeatReading | null>(null);
  const [failed, setFailed] = useState(false);
  const [simulated, setSimulated] = useState(false);

  useEffect(() => {
    const load = () =>
      fetchHeat().then(
        (r) => {
          setLive(r);
          setFailed(false);
          try {
            localStorage.setItem(CACHE, JSON.stringify(r));
          } catch {}
        },
        () => {
          setLive((old) => (old && isFromToday(old) ? old : readCache()));
          setFailed(true);
        },
      );
    void load();
    const timer = setInterval(load, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const reading = simulated ? { ...SIMULATED, time: "" } : live;
  return (
    <HeatContext
      value={{ reading, failed, stale: failed && !simulated && live !== null, simulated, setSimulated }}
    >
      {children}
    </HeatContext>
  );
}

export function HeatStrip({ link = true }: { link?: boolean }) {
  const { reading, stale, failed, simulated } = useHeat();
  if (!reading)
    return (
      <div className="bg-white px-4 py-3 text-sm" role="status">
        {failed ? "Live temperature is unavailable right now." : "Checking the heat in Karachi…"}{" "}
        {link && <Link className="font-semibold underline" href="/cool">Find water and shade</Link>}
      </div>
    );
  // Warn for the day's peak, so the morning shows what is coming.
  const level = heatLevel(Math.max(reading.now, reading.peak));
  return (
    <div className={`${level.className} flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3`} role="status">
      <strong className="font-display text-lg">{level.warn ? `Heat warning: ${level.label}` : level.label}</strong>
      <span>
        Feels like {reading.now}°C now, peak {reading.peak}°C today. {level.advice}
      </span>
      {simulated && <span className="rounded bg-navy px-2 py-0.5 text-sm font-semibold text-white">Demo: simulated heatwave</span>}
      {stale && <span className="text-sm">Last updated {new Date(reading.time).toLocaleString("en-PK")}</span>}
      {link && <Link className="font-semibold underline" href="/cool">Find water and shade</Link>}
    </div>
  );
}

export function SimulateSwitch() {
  const { simulated, setSimulated } = useHeat();
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
      <input type="checkbox" className="size-5 accent-leaf" checked={simulated} onChange={(e) => setSimulated(e.target.checked)} />
      Simulate heatwave (demo)
    </label>
  );
}
