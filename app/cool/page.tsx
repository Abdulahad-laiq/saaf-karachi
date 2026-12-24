"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { HeatStrip, SimulateSwitch } from "@/components/heat";
import { Map } from "@/components/map";
import { COOL_COUNTS, formatDistance, inKarachi, KARACHI, nearestCoolPoints, type LatLng } from "@/lib/geo";
import { locate } from "@/lib/locate";

// Few water points are mapped in the west and north of the city.
const FAR_METRES = 2000;

export default function CoolPage() {
  const [you, setYou] = useState<LatLng | null>(null);
  const [show, setShow] = useState({ water: true, shade: true });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Counts location changes, so a slow GPS answer cannot replace a newer choice.
  const latest = useRef(0);

  const find = useCallback(async () => {
    const id = ++latest.current;
    setBusy(true);
    setMessage(null);
    try {
      const p = await locate();
      if (id !== latest.current) return;
      if (inKarachi(p)) setYou(p);
      else setMessage("Your device says you are outside Karachi. Tap the map to set your location.");
    } catch (e) {
      if (id === latest.current) setMessage(`${(e as Error).message} You can tap the map to set your location.`);
    }
    setBusy(false);
  }, []);

  function pick(p: LatLng) {
    latest.current++;
    setBusy(false);
    if (!inKarachi(p)) return setMessage("Please pick a place in Karachi.");
    setMessage(null);
    setYou(p);
  }

  // Someone who has already allowed location does not need to press the button again.
  useEffect(() => {
    navigator.permissions?.query({ name: "geolocation" }).then(
      (permission) => {
        if (permission.state === "granted" && latest.current === 0) void find();
      },
      () => {},
    );
  }, [find]);

  const from = you ?? KARACHI;
  const waterIsFar = you !== null && nearestCoolPoints(you, "water")[0].metres > FAR_METRES;
  // The 4 nearest of each kind, numbered 1 to 4 by distance. The map shows the same numbers.
  const nearest = {
    water: nearestCoolPoints(from, "water").slice(0, 4),
    shade: nearestCoolPoints(from, "shade").slice(0, 4),
  };
  const numbers = Object.fromEntries([nearest.water, nearest.shade].flatMap((list) => list.map((c, i) => [c.id, i + 1])));
  return (
    <>
      <HeatStrip link={false} />
      <div className="mx-auto w-full max-w-6xl p-4 pb-10">
        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <h1 className="mr-auto text-3xl">Stay cool</h1>
          <SimulateSwitch />
          <button className="btn" onClick={find} disabled={busy}>{busy ? "Finding you…" : "Use my current location"}</button>
        </div>
        {message && <p role="alert" className="mb-4 rounded-md bg-sun p-3 font-semibold">{message}</p>}
        <p className="mb-2">
          {you ? "Showing the points nearest to you. Not the right spot? Tap the map to move it." : "Use your current location, or tap the map, to see the points nearest to you."}
        </p>
        <div className="mb-3 flex flex-wrap gap-x-5 text-sm font-semibold">
          {(["water", "shade"] as const).map((type) => (
            <label key={type} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-5 accent-leaf" checked={show[type]} onChange={(e) => setShow({ ...show, [type]: e.target.checked })} />
              {type === "water" ? "Show water" : "Show shade"}: {COOL_COUNTS[type]}
            </label>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
          <div className="h-[45dvh] overflow-hidden rounded-lg border border-line lg:h-[70dvh]">
            <Map showWater={show.water} showShade={show.shade} you={you} onPick={pick} coolNumbers={numbers} />
          </div>
          <div className="space-y-5">
            {(["water", "shade"] as const).filter((type) => show[type]).map((type) => (
              <section key={type}>
                <h2 className="mb-1 text-xl">{type === "water" ? "Nearest water" : "Nearest shade"}</h2>
                {type === "water" && waterIsFar && (
                  <p className="mb-2 rounded-md bg-sun p-3 font-semibold">No water point is mapped within 2 km of you. Carry your own water.</p>
                )}
                <ul className="panel divide-y divide-line">
                  {nearest[type].map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-md text-sm font-bold text-white" style={{ background: type === "water" ? "#1c6fd1" : "#3d7a1f" }}>
                        {numbers[c.id]}
                      </span>
                      <span className="mr-auto">
                        {c.name}
                        <span className="block text-sm text-muted">{formatDistance(c.metres)} from {you ? "you" : "central Karachi"}</span>
                      </span>
                      <a className="flex min-h-11 items-center font-semibold text-leaf underline" target="_blank" rel="noreferrer" aria-label={`Directions to ${c.name}`} href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`}>
                        Directions
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="text-sm text-muted">Points come from OpenStreetMap and have not been checked in person. Shade points are parks.</p>
            <section>
              <h2 className="mb-1 text-xl">Heatstroke signs</h2>
              <p>Confusion, fainting, very hot skin or a seizure is an emergency. Call an ambulance, move the person to shade and cool them with water.</p>
            </section>
            <p className="text-sm text-muted">Weather data by <a className="underline" href="https://open-meteo.com/">Open-Meteo</a>. Heat levels are guidance, not an official alert.</p>
          </div>
        </div>
      </div>
    </>
  );
}
