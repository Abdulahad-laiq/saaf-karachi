export type Status = "open" | "claimed" | "cleaned";

export type Recyclable = { item: string; material: string; recyclable: boolean };

export type Report = {
  id: string;
  photo_path: string;
  lat: number;
  lng: number;
  area: string;
  note: string | null;
  status: Status;
  reporter_id: string | null;
  claimed_by: string | null;
  volunteer_name: string | null;
  claimed_at: string | null;
  after_photo_path: string | null;
  cleaned_at: string | null;
  recyclables: Recyclable[] | null;
  created_at: string;
};

export const STATUS: Record<Status, { label: string; color: string; symbol: string }> = {
  open: { label: "Needs cleaning", color: "#c8372d", symbol: "!" },
  claimed: { label: "Claimed", color: "#e6a100", symbol: "…" },
  cleaned: { label: "Cleaned", color: "#0b7a3e", symbol: "✓" },
};
