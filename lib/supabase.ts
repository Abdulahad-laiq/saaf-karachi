import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isConfigured = Boolean(url && key);

// The placeholder lets the app build and show a setup message without keys.
export const supabase = createClient(
  url || "https://not-configured.supabase.co",
  key || "not-configured",
);

export const photoUrl = (path: string) =>
  supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
