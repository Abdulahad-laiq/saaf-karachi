"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { LoginPrompt, useAuth } from "@/components/auth";
import { Map } from "@/components/map";
import { PhotoInput } from "@/components/photo-input";
import { areaCentre, AREA_NAMES, distance, inKarachi, nearestArea, type LatLng } from "@/lib/geo";
import { locate } from "@/lib/locate";
import { supabase } from "@/lib/supabase";
import { uploadPhoto } from "@/lib/upload";

// A pin this close to a town's centre may belong to it, so choosing that town keeps the pin.
const SAME_TOWN_METRES = 4000;

export default function ReportPage() {
  const router = useRouter();
  const { profile, loading } = useAuth();
  const [photo, setPhoto] = useState<File | null>(null);
  const [place, setPlace] = useState<LatLng | null>(null);
  const [area, setArea] = useState("");
  // True while the pin is only at a town's centre, not at the real spot.
  const [rough, setRough] = useState(false);
  // Counts location changes, so a slow GPS answer cannot replace a newer choice.
  const latest = useRef(0);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<"locating" | "sending" | null>(null);

  if (loading) return <p className="p-6">Loading…</p>;
  if (!profile) return <LoginPrompt>Log in to report a garbage pile. It takes less than a minute to sign up.</LoginPrompt>;

  function pick(p: LatLng) {
    latest.current++;
    if (!inKarachi(p)) return setMessage("That spot is outside Karachi. Choose a town or tap the map instead.");
    setMessage(null);
    setPlace(p);
    setArea(nearestArea(p));
    setRough(false);
  }

  function chooseTown(name: string) {
    latest.current++;
    setMessage(null);
    setArea(name);
    const centre = areaCentre(name);
    if (!centre || (place && !rough && distance(place, centre) <= SAME_TOWN_METRES)) return;
    setPlace(centre);
    setRough(true);
  }

  async function useMyLocation() {
    const id = ++latest.current;
    setBusy("locating");
    setMessage(null);
    try {
      const p = await locate();
      if (id === latest.current) pick(p);
    } catch (e) {
      if (id === latest.current) setMessage(`${(e as Error).message} Choose a town or tap the map instead.`);
    }
    setBusy(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!photo) return setMessage("Add a photo of the garbage.");
    if (!place) return setMessage("Set the location: use your current location, choose a town or tap the map.");
    setBusy("sending");
    setMessage(null);
    try {
      const photo_path = await uploadPhoto(photo, profile!.id);
      const id = crypto.randomUUID();
      const { error } = await supabase
        .from("reports")
        .insert({ id, photo_path, lat: place.lat, lng: place.lng, area, note: note.trim() || null });
      if (error) throw new Error("The report was not saved. Please try again.");
      router.push(`/reports/${id}?new=1`);
    } catch (err) {
      setMessage((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-2xl space-y-5 p-4 pb-10">
      <h1 className="text-3xl">Report garbage</h1>
      <PhotoInput label="Photo of the garbage" file={photo} onChange={setPhoto} />
      <p className="-mt-3 text-sm text-muted">Keep faces and number plates out of the photo. Everyone can see it, and Google Gemini checks it for recyclables.</p>
      <fieldset>
        <legend className="mb-2 font-semibold">Location</legend>
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn" onClick={useMyLocation} disabled={busy !== null}>
            {busy === "locating" ? "Finding you…" : "Use my current location"}
          </button>
          <select className="field" aria-label="Town or place" value={area} onChange={(e) => chooseTown(e.target.value)}>
            <option value="" disabled>Or choose a town or place</option>
            {AREA_NAMES.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div className="h-72 overflow-hidden rounded-md border-2 border-line">
          <Map picked={place} onPick={pick} />
        </div>
        {rough ? (
          <p role="status" className="mt-2 rounded-md bg-sun p-3 font-semibold">The pin is at the centre of {area}. Drag it to the garbage so volunteers can find it.</p>
        ) : (
          <p className="mt-1 text-sm text-muted">{place ? `The pin is in ${area}. Drag it to adjust the spot.` : "You can also tap the map to place a pin."}</p>
        )}
      </fieldset>
      <label className="block">
        <span className="mb-1 block font-semibold">Note (optional)</span>
        <textarea className="field" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Example: behind the school gate, blocking the footpath" />
      </label>
      {message && <p role="alert" className="rounded-md bg-sun p-3 font-semibold">{message}</p>}
      <button className="btn w-full" disabled={busy !== null}>{busy === "sending" ? "Sending report…" : "Send report"}</button>
    </form>
  );
}
