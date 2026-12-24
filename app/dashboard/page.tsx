"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import { LoginPrompt, useAuth } from "@/components/auth";
import { HeatStrip, SimulateSwitch } from "@/components/heat";
import { Map } from "@/components/map";
import { StatusTag, when } from "@/components/report-card";
import { COOL_COUNTS, COOL_NUMBERS, COOL_POINTS, nearestArea, urgentPoint, type LatLng } from "@/lib/geo";
import { photoUrl, supabase } from "@/lib/supabase";
import { STATUS, type Status } from "@/lib/types";
import { useReports, type AdminReport } from "@/lib/use-reports";

const AreaChart = dynamic(() => import("@/components/area-chart"), { ssr: false });

type View = "all" | Status;
type Sort = "priority" | "newest" | "oldest" | "area";
type Row = { r: AdminReport; urgent: ReturnType<typeof urgentPoint> };

const PAGE = 10;
const time = (iso: string) => Date.parse(iso);

const inView = ({ r }: Row, view: View) => view === "all" || r.status === view;

// Urgent piles first, then unfinished ones from the oldest, then cleaned ones.
const rank = ({ r, urgent }: Row) => (urgent ? 0 : r.status !== "cleaned" ? 1 : 2);
const SORTS: Record<Sort, { label: string; compare: (a: Row, b: Row) => number }> = {
  priority: { label: "Most urgent", compare: (a, b) => rank(a) - rank(b) || time(a.r.created_at) - time(b.r.created_at) },
  newest: { label: "Newest", compare: (a, b) => time(b.r.created_at) - time(a.r.created_at) },
  oldest: { label: "Oldest", compare: (a, b) => time(a.r.created_at) - time(b.r.created_at) },
  area: { label: "Area A to Z", compare: (a, b) => a.r.area.localeCompare(b.r.area) },
};

function downloadCsv(rows: Row[]) {
  // A leading =, +, - or @ would run as a formula in Excel, so those cells start with a quote mark.
  const cell = (v: string | number) => {
    const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [
    ["Area", "Status", "Near", "Reported", "Reported by", "Volunteer", "Cleaned", "Latitude", "Longitude", "Note"],
    ...rows.map(({ r, urgent }) => [
      r.area, STATUS[r.status].label, urgent?.type ?? "", r.created_at, r.reporter_name ?? "", r.volunteer_name ?? "",
      r.cleaned_at ?? "", r.lat, r.lng, r.note ?? "",
    ]),
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "saaf-karachi-reports.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Dashboard() {
  const { profile, loading } = useAuth();
  const isAdmin = profile?.role === "admin";
  const { reports, error, refresh } = useReports({ admin: true, enabled: isAdmin });
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>("all");
  // Set when the list shows water or shade places instead of reports.
  const [places, setPlaces] = useState<"water" | "shade" | null>(null);
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("priority");
  const [limit, setLimit] = useState(PAGE);
  const [focus, setFocus] = useState<(LatLng & { id: string }) | null>(null);
  const [points, setPoints] = useState({ water: true, shade: false });
  const mapBox = useRef<HTMLDivElement>(null);
  const listBox = useRef<HTMLDivElement>(null);

  if (loading) return <p className="p-6">Loading…</p>;
  if (!profile) return <LoginPrompt>Log in with an admin account to open the dashboard.</LoginPrompt>;
  if (!isAdmin) return <p className="panel mx-auto mt-8 max-w-md p-6 text-center">The dashboard is for admins only. Your account is a volunteer account.</p>;
  if (!reports) return <p className="p-6" role={error ? "alert" : undefined}>{error ?? "Loading dashboard…"}</p>;

  const words = search.trim().toLowerCase();
  const found: Row[] = reports
    .filter((r) => !words || [r.area, r.note, r.reporter_name, r.volunteer_name].some((v) => v?.toLowerCase().includes(words)))
    .map((r) => ({ r, urgent: urgentPoint(r) }));
  // Totals ignore the chosen total, and the chart ignores the chosen area, so there is always something to switch to.
  const forTotals = found.filter(({ r }) => !area || r.area === area);
  const forChart = found.filter((row) => inView(row, view)).map(({ r }) => r);
  const rows = forTotals.filter((row) => inView(row, view)).sort(SORTS[sort].compare);
  const mapReports = rows.map(({ r }) => r);
  const areas = [...new Set(reports.map((r) => r.area))].sort();
  if (area && !areas.includes(area)) areas.push(area);

  const count = (v: View) => forTotals.filter((row) => inView(row, v)).length;
  const tiles: { view: View; label: string; color: string }[] = [
    { view: "all", label: "All reports", color: "#14235c" },
    { view: "open", label: "Needs cleaning", color: STATUS.open.color },
    { view: "claimed", label: "Claimed", color: STATUS.claimed.color },
    { view: "cleaned", label: "Cleaned", color: STATUS.cleaned.color },
  ];

  const materials: Record<string, number> = {};
  for (const r of mapReports)
    for (const m of new Set((r.recyclables ?? []).filter((x) => x.recyclable).map((x) => x.material)))
      materials[m] = (materials[m] ?? 0) + 1;

  // Any filter change goes back to the first rows and the wider map.
  function filter(change: () => void) {
    change();
    setLimit(PAGE);
    setFocus(null);
    setConfirming(null);
  }
  const pickArea = (a: string) => filter(() => setArea(a === area ? "" : a));
  const filtered = places !== null || view !== "all" || area !== "" || words !== "";
  const clear = () => filter(() => { setPlaces(null); setView("all"); setArea(""); setSearch(""); });
  const scrollToList = () => listBox.current?.scrollIntoView({ block: "start", behavior: "smooth" });

  const placeRows = COOL_POINTS.filter((c) => c.type === places)
    .map((c) => ({ ...c, area: nearestArea(c) }))
    .filter((c) => (!area || c.area === area) && (!words || `${c.name} ${c.area}`.toLowerCase().includes(words)));
  const total = places ? placeRows.length : rows.length;

  function choosePlaces(kind: "water" | "shade") {
    filter(() => setPlaces(places === kind ? null : kind));
    setPoints((p) => ({ ...p, [kind]: true }));
    scrollToList();
  }

  // Centre on a real pile, so the map never opens on an empty spot between far-apart ones.
  const areaCenter = area ? (mapReports[0] ?? reports.find((r) => r.area === area)) : undefined;

  function showOnMap(r: LatLng & { id: string }) {
    setFocus({ id: r.id, lat: r.lat, lng: r.lng });
    mapBox.current?.scrollIntoView({ block: "center" });
  }
  async function release(id: string) {
    setBusy(true);
    const { error } = await supabase.rpc("release_report", { p_id: id });
    setMessage(error ? { text: error.message, ok: false } : { text: "The clean-up is open for volunteers again.", ok: true });
    await refresh();
    setBusy(false);
  }
  async function remove(id: string) {
    setConfirming(null);
    setBusy(true);
    const { error } = await supabase.from("reports").delete().eq("id", id);
    setMessage(error ? { text: "The report was not deleted.", ok: false } : { text: "Report deleted.", ok: true });
    await refresh();
    setBusy(false);
  }

  const small = "inline-flex min-h-11 items-center rounded-md border px-3 text-sm font-semibold md:min-h-9";
  const plain = `${small} border-line bg-white hover:bg-mist`;
  const danger = `${small} border-[#b3261e] text-[#b3261e] hover:bg-[#fdeceb]`;

  return (
    <>
      <HeatStrip />
      <div className="mx-auto w-full max-w-7xl space-y-5 p-4 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div>
            <h1 className="text-3xl">Dashboard</h1>
            <p className="text-sm text-muted">Updates every 15 seconds. Select a total or an area to filter everything below.</p>
          </div>
          <SimulateSwitch />
        </div>

        {error && <p role="alert" className="rounded-md bg-sun p-3 font-semibold">{error}</p>}
        {message && (
          <div role="status" className={`flex items-center justify-between gap-3 rounded-md px-3 py-1 font-semibold ${message.ok ? "bg-[#d9efe2]" : "bg-sun"}`}>
            <span>{message.text}</span>
            <button className="min-h-11 px-2 text-sm underline" onClick={() => setMessage(null)}>Dismiss</button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map((t) => (
            <button
              key={t.view}
              aria-pressed={!places && view === t.view}
              onClick={() => {
                filter(() => {
                  setView(!places && view === t.view ? "all" : t.view);
                  setPlaces(null);
                });
                scrollToList();
              }}
              className={`rounded-lg border border-t-4 bg-white px-4 py-3 text-left hover:shadow-md ${!places && view === t.view ? "border-navy ring-2 ring-navy" : "border-line"}`}
              style={{ borderTopColor: t.color }}
            >
              <span className="block font-display text-4xl font-bold">{count(t.view)}</span>
              <span className="text-sm text-muted">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {([
            { kind: "water", label: "Water points in Karachi", color: "#1c6fd1" },
            { kind: "shade", label: "Shade points in Karachi", color: "#4b8f29" },
          ] as const).map((s) => (
            <button
              key={s.kind}
              aria-pressed={places === s.kind}
              onClick={() => choosePlaces(s.kind)}
              className={`rounded-lg border border-t-4 bg-white px-4 py-3 text-left hover:shadow-md ${places === s.kind ? "border-navy ring-2 ring-navy" : "border-line"}`}
              style={{ borderTopColor: s.color }}
            >
              <span className="block font-display text-4xl font-bold">{COOL_COUNTS[s.kind]}</span>
              <span className="text-sm text-muted">{s.label}</span>
            </button>
          ))}
        </div>

        <section aria-label="Filters" className="panel grid items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
          <label className="text-sm font-semibold">
            Search
            <input type="search" className="field mt-1 font-normal" placeholder="Area, note, reporter or volunteer" value={search} onChange={(e) => filter(() => setSearch(e.target.value))} />
          </label>
          <label className="text-sm font-semibold">
            Area
            <select className="field mt-1 font-normal" value={area} onChange={(e) => filter(() => setArea(e.target.value))}>
              <option value="">All areas</option>
              {areas.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">
            Sort list by
            <select className="field mt-1 font-normal" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
            </select>
          </label>
          <button className="btn-quiet" disabled={!filtered} onClick={clear}>Clear filters</button>
        </section>

        <section className="panel scroll-mt-2" ref={listBox}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 className="text-xl">{places === "water" ? "Water points" : places === "shade" ? "Shade points" : "Reports"}</h2>
              <p className="text-sm text-muted" role="status">
                {places
                  ? `${placeRows.length} of ${COOL_COUNTS[places]} places. Not checked in person.`
                  : filtered ? `${rows.length} of ${reports.length} reports match your filters` : `${reports.length} reports`}
              </p>
            </div>
            {places ? (
              <button className="btn-quiet" onClick={() => filter(() => setPlaces(null))}>Back to reports</button>
            ) : (
              <button className="btn-quiet" disabled={!rows.length} onClick={() => downloadCsv(rows)}>Download CSV</button>
            )}
          </div>
          {places ? (
            placeRows.length === 0 ? <p className="border-t border-line p-4">No places match. Try clearing the filters.</p> : (
              <ul className="divide-y divide-line border-t border-line">
                {placeRows.slice(0, limit).map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 hover:bg-mist">
                    <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-md text-xl font-bold text-white" style={{ background: c.type === "water" ? "#1c6fd1" : "#3d7a1f" }}>
                      {COOL_NUMBERS[c.id]}
                    </span>
                    <div className="mr-auto min-w-0">
                      <p className="font-semibold">{c.name}</p>
                      <p className="text-sm text-muted">{c.type === "water" ? "Drinking water" : "Park with likely shade"} near {c.area}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className={plain} aria-label={`Show ${c.name} on the map`} onClick={() => showOnMap(c)}>Map</button>
                      <a className={plain} target="_blank" rel="noreferrer" aria-label={`Directions to ${c.name}`} href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`}>Directions</a>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : rows.length === 0 ? (
            <p className="border-t border-line p-4">{reports.length ? "No reports match. Try clearing the filters." : "No reports yet."}</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {rows.slice(0, limit).map(({ r, urgent }) => (
                <li key={r.id} className="grid items-center gap-x-4 gap-y-3 p-4 hover:bg-mist md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_auto]">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl(r.after_photo_path ?? r.photo_path)} alt="" loading="lazy" className="size-20 shrink-0 rounded-md bg-line object-cover" />
                    <div className="min-w-0">
                      <Link className="font-semibold underline" href={`/reports/${r.id}`}>{r.area}</Link>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <StatusTag status={r.status} />
                        {urgent && <span className="rounded bg-sun px-2 text-sm font-semibold">Near {urgent.type}</span>}
                      </div>
                      {r.note && <p className="truncate text-sm text-muted">{r.note}</p>}
                    </div>
                  </div>
                  <div className="min-w-0 text-sm break-words">
                    <p>Reported {when(r.created_at)} <span className="text-muted">by {r.reporter_name ?? "a deleted user"}</span></p>
                    <p>{r.cleaned_at ? `Cleaned ${when(r.cleaned_at)}` : r.volunteer_name ? "Claimed" : "No volunteer yet"}{r.volunteer_name && <span className="text-muted"> by {r.volunteer_name}</span>}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 md:w-64 md:justify-end">
                    {confirming === r.id ? (
                      <>
                        <button className={danger} disabled={busy} onClick={() => remove(r.id)}>Yes, delete</button>
                        <button className={plain} onClick={() => setConfirming(null)}>Keep</button>
                      </>
                    ) : (
                      <>
                        <button className={plain} aria-label={`Show ${r.area} report on the map`} onClick={() => showOnMap(r)}>Map</button>
                        {r.status === "claimed" && <button className={plain} disabled={busy} aria-label={`Release clean-up in ${r.area}`} onClick={() => release(r.id)}>Release</button>}
                        <button className={danger} disabled={busy} aria-label={`Delete report in ${r.area}`} onClick={() => setConfirming(r.id)}>Delete</button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {total > limit && (
            <div className="border-t border-line p-4 text-center">
              <button className="btn-quiet" onClick={() => setLimit(limit + PAGE)}>Show more ({total - limit} left)</button>
            </div>
          )}
        </section>

        <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
          <section className="panel min-w-0 p-4" ref={mapBox}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
              <h2 className="text-xl">Live map</h2>
              <div className="flex flex-wrap gap-x-4 text-sm font-semibold">
                {(["water", "shade"] as const).map((k) => (
                  <label key={k} className="inline-flex min-h-11 cursor-pointer items-center gap-2 capitalize">
                    <input type="checkbox" className="size-5 accent-leaf" checked={points[k]} onChange={(e) => setPoints({ ...points, [k]: e.target.checked })} />
                    {k}: {COOL_COUNTS[k]}
                  </label>
                ))}
                {focus && <button className="min-h-11 underline" onClick={() => setFocus(null)}>Reset map</button>}
              </div>
            </div>
            <div className="h-96 overflow-hidden rounded-md border border-line">
              {/* The map reads its centre only when it opens, so a new key moves it. */}
              <Map key={focus?.id ?? area} reports={mapReports} showWater={points.water} showShade={points.shade} center={focus ?? areaCenter} zoom={focus ? 16 : area ? 13 : 11} />
            </div>
            <p className="mt-2 text-sm text-muted">A yellow ring marks an urgent pile, within 300 m of water or shade.</p>
          </section>
          <section className="panel min-w-0 p-4">
            <h2 className="text-xl">Reports by area</h2>
            <p className="mb-2 text-sm text-muted">Select an area to filter by it. Select it again to clear.</p>
            {forChart.length ? <AreaChart reports={forChart} selected={area} onSelect={pickArea} /> : <p>No reports match.</p>}
          </section>
        </div>

        <section className="panel p-4">
          <h2 className="mb-1 text-xl">Recyclable materials</h2>
          <p className="mb-2 text-sm text-muted">How many of these reports contain each material, as spotted by Gemini.</p>
          {Object.keys(materials).length === 0 ? <p>No recyclable items found yet.</p> : (
            <ul className="flex flex-wrap gap-x-8 gap-y-2">
              {Object.entries(materials).sort((a, b) => b[1] - a[1]).map(([m, n]) => (
                <li key={m}><strong className="font-display text-2xl">{n}</strong> <span className="capitalize">{m}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
