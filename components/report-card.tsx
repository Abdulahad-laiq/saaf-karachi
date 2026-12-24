import Link from "next/link";
import { photoUrl } from "@/lib/supabase";
import { urgentPoint } from "@/lib/geo";
import { STATUS, type Report, type Status } from "@/lib/types";

export function StatusTag({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <span aria-hidden className="grid size-5 place-items-center rounded-full text-xs text-white" style={{ background: s.color }}>{s.symbol}</span>
      {s.label}
    </span>
  );
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function ReportCard({ report }: { report: Report }) {
  const urgent = urgentPoint(report);
  return (
    <Link href={`/reports/${report.id}`} className="flex gap-3 border-b border-line p-3 hover:bg-mist">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(report.after_photo_path ?? report.photo_path)} alt="" loading="lazy" className="size-20 shrink-0 rounded-md bg-line object-cover" />
      <span className="min-w-0">
        <span className="block font-semibold">{report.area}</span>
        <StatusTag status={report.status} />
        <span className="block text-sm text-muted">{when(report.created_at)}</span>
        {urgent && <span className="mt-1 inline-block rounded bg-sun px-2 text-sm font-semibold">Urgent: near {urgent.type}</span>}
      </span>
    </Link>
  );
}
