"use client";
import Link from "next/link";
import { useState } from "react";
import { HeatStrip } from "@/components/heat";
import { Map } from "@/components/map";
import { ReportCard } from "@/components/report-card";
import { COOL_COUNTS } from "@/lib/geo";
import { isConfigured } from "@/lib/supabase";
import { useReports } from "@/lib/use-reports";
import { STATUS, type Status } from "@/lib/types";

const FILTERS: ("all" | Status)[] = ["all", "open", "claimed", "cleaned"];

export default function Home() {
  const { reports, error } = useReports();
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [showWater, setShowWater] = useState(true);
  const [showShade, setShowShade] = useState(true);
  const shown = (reports ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <>
      <HeatStrip />
      <div className="flex flex-1 flex-col lg:h-[calc(100dvh-9.75rem)] lg:flex-none lg:flex-row">
        <div className="relative h-[52dvh] lg:h-auto lg:flex-1">
          <Map reports={shown} showWater={showWater} showShade={showShade} />
          <Link href="/report" className="btn absolute bottom-6 left-4 z-[1000] shadow-lg">Report garbage</Link>
        </div>
        <section className="flex flex-col bg-white lg:w-96 lg:border-l lg:border-line" aria-label="Reports">
          <div className="border-b border-line p-3">
            <h1 className="mb-2 text-xl">Garbage reports</h1>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={`min-h-9 rounded-md border px-2.5 text-sm font-semibold ${filter === f ? "border-navy bg-navy text-white" : "border-line bg-white"}`}
                >
                  {f === "all" ? "All" : STATUS[f].label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 text-sm">
              <label className="flex min-h-9 items-center gap-2">
                <input type="checkbox" className="size-4 accent-leaf" checked={showWater} onChange={(e) => setShowWater(e.target.checked)} />
                Show water: {COOL_COUNTS.water}
              </label>
              <label className="flex min-h-9 items-center gap-2">
                <input type="checkbox" className="size-4 accent-leaf" checked={showShade} onChange={(e) => setShowShade(e.target.checked)} />
                Show shade: {COOL_COUNTS.shade}
              </label>
            </div>
          </div>
          <div className="lg:flex-1 lg:overflow-y-auto">
            {error && <p className="p-4" role="alert">{error}</p>}
            {!reports && !error && isConfigured && <p className="p-4 text-muted">Loading reports…</p>}
            {reports && shown.length === 0 && (
              <p className="p-4 text-muted">
                {reports.length === 0 ? "No reports yet. Be the first to report a pile near you." : "No reports with this status."}
              </p>
            )}
            {shown.map((r) => <ReportCard key={r.id} report={r} />)}
          </div>
        </section>
      </div>
    </>
  );
}
