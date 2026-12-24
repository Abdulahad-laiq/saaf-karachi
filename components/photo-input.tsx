"use client";
import { useEffect, useMemo } from "react";

export function PhotoInput({ label, file, onChange }: { label: string; file: File | null; onChange: (f: File | null) => void }) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <label className="block">
      <span className="mb-1 block font-semibold">{label}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview && <img src={preview} alt="Your chosen photo" className="mb-2 max-h-64 w-full rounded-md object-cover" />}
      <input
        type="file"
        accept="image/*"
        className="field file:mr-3 file:rounded file:border-0 file:bg-navy file:px-3 file:py-1.5 file:font-semibold file:text-white"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}
