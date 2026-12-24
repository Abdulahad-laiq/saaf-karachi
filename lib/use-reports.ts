"use client";
import { useCallback, useEffect, useState } from "react";
import { isConfigured, supabase } from "./supabase";
import type { Report } from "./types";

export type AdminReport = Report & { reporter_name: string | null };

async function load(admin: boolean): Promise<AdminReport[]> {
  if (admin) {
    const { data, error } = await supabase.rpc("admin_reports");
    if (error) throw error;
    return (data as { report: Report; reporter_name: string | null }[]).map((row) => ({
      ...row.report,
      reporter_name: row.reporter_name,
    }));
  }
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data as Report[]).map((r) => ({ ...r, reporter_name: null }));
}

/** Loads reports and refreshes them every 15 seconds while the page is visible. */
export function useReports({ admin = false, enabled = true } = {}) {
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () =>
      load(admin).then(
        (rows) => {
          setReports(rows);
          setError(null);
        },
        () => setError("Could not load reports. Check your connection; we will keep trying."),
      ),
    [admin],
  );

  useEffect(() => {
    if (!enabled || !isConfigured) return;
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [enabled, refresh]);

  return { reports, error, refresh };
}
