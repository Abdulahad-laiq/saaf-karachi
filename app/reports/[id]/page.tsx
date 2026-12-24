"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LoginPrompt, useAuth } from "@/components/auth";
import { Map } from "@/components/map";
import { PhotoInput } from "@/components/photo-input";
import { StatusTag, when } from "@/components/report-card";
import { formatDistance, urgentPoint } from "@/lib/geo";
import { photoUrl, supabase } from "@/lib/supabase";
import type { Report } from "@/lib/types";
import { uploadPhoto } from "@/lib/upload";

export default function ReportDetails() {
  const { id } = useParams<{ id: string }>();
  const { profile, loading } = useAuth();
  const [report, setReport] = useState<Report | null | undefined>();
  const [after, setAfter] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState<"idle" | "working" | "failed">("idle");
  const aiStarted = useRef(false);

  const load = useCallback(
    () =>
      supabase.from("reports").select("*").eq("id", id).maybeSingle()
        .then(({ data, error }) => {
          // Keep what is on screen if the connection drops. 22P02 means the link has an invalid id.
          if (!error || error.code === "22P02") setReport((data as Report) ?? null);
        }),
    [id],
  );
  // Refresh so a volunteer sees when someone else claims or finishes this clean-up.
  useEffect(() => {
    void load();
    const refresh = () => { if (!document.hidden) void load(); };
    const timer = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const findRecyclables = useCallback(async () => {
    setAi("working");
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/recycle", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` },
        body: JSON.stringify({ reportId: id }),
      });
      if (!res.ok) throw new Error();
      await load();
      setAi("idle");
    } catch {
      setAi("failed");
    }
  }, [id, load]);

  // Right after reporting, check the photo once without making the user wait.
  const isMine = Boolean(profile && report && report.reporter_id === profile.id);
  const needsCheck = isMine && report?.recyclables === null;
  useEffect(() => {
    const isNew = new URLSearchParams(window.location.search).has("new");
    if (!needsCheck || !isNew || aiStarted.current) return;
    aiStarted.current = true;
    void Promise.resolve().then(findRecyclables);
  }, [needsCheck, findRecyclables]);

  async function act(work: () => Promise<{ error: { message: string } | null }>) {
    setBusy(true);
    setMessage(null);
    try {
      const { error } = await work();
      if (error) throw error;
    } catch (e) {
      const text = (e as Error).message;
      // Browsers word a lost connection differently: "Failed to fetch", "Load failed", "NetworkError".
      setMessage(/failed to fetch|load failed|networkerror/i.test(text) ? "No connection. Check your internet and try again." : text);
    }
    await load();
    setBusy(false);
  }

  if (report === undefined) return <p className="p-6">Loading…</p>;
  if (report === null) return <p className="p-6">This report was not found. It may have been removed.</p>;

  const urgent = urgentPoint(report);
  const myClaim = report.status === "claimed" && report.claimed_by === profile?.id;

  return (
    <div className="mx-auto w-full max-w-5xl p-4 pb-10">
      <h1 className="text-3xl">{report.area}</h1>
      <div className="mb-4 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        <StatusTag status={report.status} />
        <span className="text-sm text-muted">Reported {when(report.created_at)}</span>
        {urgent && (
          <span className="rounded bg-sun px-2 text-sm font-semibold">
            Urgent: {formatDistance(urgent.metres)} from {urgent.name}
          </span>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-4">
          <div className={`grid gap-3 ${report.after_photo_path ? "sm:grid-cols-2" : ""}`}>
            <Photo path={report.photo_path} label="Before" />
            {report.after_photo_path && <Photo path={report.after_photo_path} label="After" />}
          </div>
          {report.note && <p className="text-lg">{report.note}</p>}
        </div>

        <div className="space-y-4">
          <section className="panel p-4">
            <h2 className="mb-2 text-xl">Clean-up</h2>
            {report.status === "open" && !loading && (profile ? (
              <button className="btn w-full" disabled={busy} onClick={() => act(async () => supabase.rpc("claim_report", { p_id: id }))}>
                {busy ? "Claiming…" : "Claim this clean-up"}
              </button>
            ) : (
              <LoginPrompt>Log in to claim this clean-up.</LoginPrompt>
            ))}
            {report.status === "claimed" && !myClaim && <p>{report.volunteer_name} is cleaning this up.</p>}
            {myClaim && (
              <div className="space-y-3">
                <p>You claimed this. Add a photo once it is clean.</p>
                <PhotoInput label="After photo" file={after} onChange={setAfter} />
                <button
                  className="btn w-full"
                  disabled={busy || !after}
                  onClick={() => act(async () => {
                    const path = await uploadPhoto(after!, profile!.id);
                    return supabase.rpc("complete_report", { p_id: id, p_after_photo: path });
                  })}
                >
                  {busy ? "Saving…" : "Mark as done"}
                </button>
                <button className="btn-quiet w-full" disabled={busy} onClick={() => act(async () => {
                  const result = await supabase.rpc("release_report", { p_id: id });
                  if (!result.error) setAfter(null);
                  return result;
                })}>
                  I can&apos;t do this one
                </button>
              </div>
            )}
            {report.status === "cleaned" && <p>Cleaned by {report.volunteer_name} on {when(report.cleaned_at!)}. Shukriya!</p>}
            {message && <p role="alert" className="mt-3 rounded-md bg-sun p-3 font-semibold">{message}</p>}
          </section>

          <section className="panel p-4" aria-live="polite">
            <h2 className="mb-2 text-xl">What can be recycled</h2>
            {ai === "working" && <p>Gemini is checking the photo…</p>}
            {ai === "failed" && <p>Gemini could not check this photo. Your report is saved.</p>}
            {report.recyclables && report.recyclables.length === 0 && <p>Gemini did not spot any clear items.</p>}
            {report.recyclables && report.recyclables.length > 0 && (
              <>
                <ul className="divide-y divide-line">
                  {report.recyclables.map((r, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span>{r.item} <span className="text-muted">({r.material})</span></span>
                      <strong className={r.recyclable ? "text-leaf" : "text-muted"}>{r.recyclable ? "Recyclable" : "Not recyclable"}</strong>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-muted">AI suggestion by Gemini. Check with your local recycler.</p>
              </>
            )}
            {!report.recyclables && ai !== "working" && (isMine
              ? <button className="btn-quiet mt-2" onClick={findRecyclables}>{ai === "failed" ? "Try again" : "Check with Gemini"}</button>
              : <p className="text-muted">This photo has not been checked yet.</p>)}
          </section>

          <div className="h-56 overflow-hidden rounded-lg border border-line">
            <Map reports={[report]} showCool center={report} zoom={16} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Photo({ path, label }: { path: string; label: string }) {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(path)} alt={`${label} the clean-up`} className="max-h-[70dvh] w-full rounded-lg bg-line object-cover" />
      <figcaption className="mt-1 font-semibold">{label}</figcaption>
    </figure>
  );
}
