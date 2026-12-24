"use client";
import L from "leaflet";
import Link from "next/link";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { COOL_NUMBERS, COOL_POINTS, KARACHI, urgentPoint, type LatLng } from "@/lib/geo";
import { STATUS, type Report } from "@/lib/types";

const pin = (color: string, symbol: string, extra = "", size = 28) =>
  L.divIcon({
    className: "",
    html: `<div class="pin ${extra}" style="background:${color}">${symbol}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

// Each icon is built once, so it is not recreated on every refresh.
const coolIcons: Record<string, L.DivIcon> = {};
const coolIcon = (type: "water" | "shade", n: number) =>
  (coolIcons[`${type}${n}`] ??= pin(type === "water" ? "#1c6fd1" : "#3d7a1f", String(n), "pin-cool", 22));
const pickIcon = pin("#14235c", "+");
const youIcon = pin("#14235c", "•");

export type MapProps = {
  reports?: Report[];
  /** Shows both kinds of point. showWater and showShade override it. */
  showCool?: boolean;
  showWater?: boolean;
  showShade?: boolean;
  /** When given, only these water and shade points are shown, with these numbers. */
  coolNumbers?: Record<string, number>;
  picked?: LatLng | null;
  onPick?: (p: LatLng) => void;
  you?: LatLng | null;
  center?: LatLng;
  zoom?: number;
};

function Follow({ to }: { to: LatLng | null | undefined }) {
  const map = useMap();
  const lat = to?.lat;
  const lng = to?.lng;
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: false });
  }, [map, lat, lng]);
  return null;
}

function PickOnTap({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

export default function MapInner({ reports = [], showCool = false, showWater = showCool, showShade = showCool, coolNumbers, picked, onPick, you, center = KARACHI, zoom = 12 }: MapProps) {
  return (
    <MapContainer center={center} zoom={zoom} className="h-full w-full">
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      {COOL_POINTS.filter((c) => (c.type === "water" ? showWater : showShade) && (!coolNumbers || c.id in coolNumbers)).map((c) => (
        <Marker key={c.id} position={c} icon={coolIcon(c.type, (coolNumbers ?? COOL_NUMBERS)[c.id])} title={`${c.type === "water" ? "Water" : "Shade"} ${(coolNumbers ?? COOL_NUMBERS)[c.id]}: ${c.name}`} alt={c.name} zIndexOffset={-500}>
          <Popup>
            <strong>{(coolNumbers ?? COOL_NUMBERS)[c.id]}. {c.name}</strong>
            <br />
            {c.type === "water" ? "Drinking water" : "Park with likely shade"} (not yet checked)
          </Popup>
        </Marker>
      ))}
      {reports.map((r) => {
        const s = STATUS[r.status];
        return (
          <Marker key={r.id} position={r} icon={pin(s.color, s.symbol, urgentPoint(r) ? "pin-urgent" : "")} title={`${s.label}, ${r.area}`} alt={`${s.label}, ${r.area}`}>
            <Popup>
              <strong>{s.label}</strong>
              <br />
              {r.area}
              <br />
              <Link href={`/reports/${r.id}`}>View report</Link>
            </Popup>
          </Marker>
        );
      })}
      {onPick && <PickOnTap onPick={onPick} />}
      {onPick && <Follow to={picked} />}
      {onPick && picked && (
        <Marker
          position={picked}
          icon={pickIcon}
          draggable
          alt="Garbage location"
          eventHandlers={{
            dragend: (e) => {
              const marker = e.target as L.Marker;
              const p = marker.getLatLng();
              // Go back to the saved spot first, so a rejected move does not leave the pin in the wrong place.
              marker.setLatLng(picked);
              onPick({ lat: p.lat, lng: p.lng });
            },
          }}
        />
      )}
      {you && <Follow to={you} />}
      {you && <Marker position={you} icon={youIcon} alt="You are here" />}
    </MapContainer>
  );
}
