import type { LatLng } from "./geo";

const ask = (options: PositionOptions) =>
  new Promise<LatLng>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      reject,
      options,
    ),
  );

export async function locate(): Promise<LatLng> {
  if (!navigator.geolocation) throw new Error("This browser cannot share your location.");
  try {
    try {
      return await ask({ enableHighAccuracy: true, timeout: 10000 });
    } catch (e) {
      if ((e as GeolocationPositionError).code === 1) throw e;
      // GPS is often slow indoors, so fall back to Wi-Fi and mobile towers.
      return await ask({ enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
    }
  } catch (e) {
    throw new Error(
      (e as GeolocationPositionError).code === 1
        ? "Location is blocked for this site. Allow it in your browser settings."
        : "We could not get your location.",
    );
  }
}
