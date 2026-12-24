"use client";
import dynamic from "next/dynamic";

// Leaflet needs the browser, so it is never rendered on the server.
export const Map = dynamic(() => import("./map-inner"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center bg-white text-muted">Loading map…</div>,
});
