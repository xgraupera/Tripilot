"use client";

import { useEffect, useMemo, useRef, useState } from "react";

let googleMapsPromise: Promise<void> | null = null;

export type ItineraryMapItem = {
  day: number;
  date?: string;
  city?: string;
  activity?: string;
  notes?: string;
};

type GeocodedPoint = ItineraryMapItem & {
  lat: number;
  lng: number;
  label: string;
};

type GeocodedLocation = {
  lat: number;
  lng: number;
  name?: string;
};

type CitySuggestion = {
  name?: string;
  latitude?: number;
  longitude?: number;
};

type GoogleMapsWindow = Window &
  typeof globalThis & {
    gm_authFailure?: () => void;
  };

function loadGoogleMaps() {
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      const mapsWindow = window as GoogleMapsWindow;

      if (typeof window !== "undefined" && mapsWindow.google?.maps) {
        resolve();
        return;
      }

      if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY) {
        reject(new Error("Missing Google Maps API key"));
        return;
      }

      const previousAuthFailure = mapsWindow.gm_authFailure;
      mapsWindow.gm_authFailure = () => {
        previousAuthFailure?.();
        window.dispatchEvent(new Event("tripilot:google-maps-auth-failure"));
        googleMapsPromise = null;
        reject(new Error("Google Maps authorization failed"));
      };

      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[data-tripilot-google-maps="true"]'
      );
      if (existingScript) {
        existingScript.addEventListener("load", () => resolve(), { once: true });
        existingScript.addEventListener(
          "error",
          () => reject(new Error("Google Maps failed to load")),
          { once: true }
        );
        return;
      }

      const script = document.createElement("script");
      script.dataset.tripilotGoogleMaps = "true";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY}`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        googleMapsPromise = null;
        reject(new Error("Google Maps failed to load"));
      };
      document.head.appendChild(script);
    });
  }

  return googleMapsPromise;
}

export default function ItineraryMap({
  items,
  locale,
}: {
  items: ItineraryMapItem[];
  locale: string;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const cache = useRef(new Map<string, GeocodedLocation | null>());
  const [points, setPoints] = useState<GeocodedPoint[]>([]);
  const [loadingPoints, setLoadingPoints] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [pointError, setPointError] = useState("");

  const labels = useMemo(
    () =>
      locale === "es"
        ? {
            unavailable: "Añade ciudades o lugares concretos para verlos en el mapa.",
            loading: "Preparando mapa del itinerario...",
            failed:
              "No se pudieron ubicar los puntos. Revisa que cada día tenga una ciudad o lugar reconocible.",
            missingKey: "Falta NEXT_PUBLIC_GOOGLE_MAPS_KEY para cargar Google Maps.",
            googleFailed:
              "Google Maps no se pudo cargar. Autoriza http://localhost:3000/* en la key o revisa la configuración del dominio.",
            day: "Día",
          }
        : {
            unavailable: "Add specific cities or places to show them on the map.",
            loading: "Preparing itinerary map...",
            failed:
              "Could not place the route. Check that each day has a recognizable city or place.",
            missingKey: "Add NEXT_PUBLIC_GOOGLE_MAPS_KEY to load Google Maps.",
            googleFailed:
              "Google Maps could not load. Authorize http://localhost:3000/* on the key or check the domain settings.",
            day: "Day",
          },
    [locale]
  );

  const candidates = useMemo(
    () =>
      items
        .filter((item) => item.city?.trim() || item.activity?.trim())
        .map((item) => ({
          ...item,
          queries: buildQueries(item),
        })),
    [items]
  );

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const handleAuthFailure = () => setMapError(labels.googleFailed);
    window.addEventListener("tripilot:google-maps-auth-failure", handleAuthFailure);

    loadGoogleMaps()
      .then(() => {
        const mapStyles: google.maps.MapTypeStyle[] = [
          { elementType: "geometry", stylers: [{ color: "#f0f9fb" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#073447" }] },
          { elementType: "labels.text.stroke", stylers: [{ visibility: "off" }] },
          { featureType: "poi", stylers: [{ visibility: "off" }] },
          { featureType: "road", stylers: [{ color: "#c9e6ed" }] },
          { featureType: "water", stylers: [{ color: "#bdebf5" }] },
        ];

        mapInstance.current = new google.maps.Map(mapRef.current!, {
          center: { lat: 20, lng: 0 },
          zoom: 2,
          fullscreenControl: true,
          mapTypeControl: false,
          streetViewControl: false,
          styles: mapStyles,
          zoomControl: true,
        });
        infoWindowRef.current = new google.maps.InfoWindow({
          maxWidth: Math.max(200, Math.min(260, window.innerWidth - 56)),
        });
        setMapReady(true);
      })
      .catch((error) => {
        mapInstance.current = null;
        setMapError(
          error instanceof Error && error.message.includes("Missing")
            ? labels.missingKey
            : labels.googleFailed
        );
      });

    return () => {
      window.removeEventListener(
        "tripilot:google-maps-auth-failure",
        handleAuthFailure
      );
    };
  }, [labels.googleFailed, labels.missingKey]);

  useEffect(() => {
    let canceled = false;

    async function loadPoints() {
      if (candidates.length === 0) {
        setPoints([]);
        setPointError("");
        setLoadingPoints(false);
        return;
      }

      setLoadingPoints(true);
      setPointError("");

      try {
        const resolved = await Promise.all(
          candidates.map(async (item) => {
            for (const query of item.queries) {
              const key = normalizeQuery(query);
              if (!key) continue;

              if (!cache.current.has(key)) {
                cache.current.set(key, await geocode(query));
              }

              const location = cache.current.get(key);
              if (location) return buildPoint(item, location, labels.day);
            }

            return null;
          })
        );

        if (canceled) return;

        const nextPoints = resolved.filter(Boolean) as GeocodedPoint[];
        setPoints(nextPoints);
        setPointError(nextPoints.length === 0 ? labels.failed : "");
      } catch {
        if (!canceled) {
          setPoints([]);
          setPointError(labels.failed);
        }
      } finally {
        if (!canceled) setLoadingPoints(false);
      }
    }

    loadPoints();

    return () => {
      canceled = true;
    };
  }, [candidates, labels.day, labels.failed]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!mapReady || !map) return;

    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
    polylineRef.current?.setMap(null);
    polylineRef.current = null;
    infoWindowRef.current?.close();

    if (!points.length) {
      map.setCenter({ lat: 20, lng: 0 });
      map.setZoom(2);
      return;
    }

    const bounds = new google.maps.LatLngBounds();
    const routePath = points.map((point) => {
      const position = { lat: point.lat, lng: point.lng };
      bounds.extend(position);

      const marker = new google.maps.Marker({
        position,
        map,
        title: point.label,
        label: {
          text: String(point.day).slice(0, 2),
          color: "#ffffff",
          fontSize: "12px",
          fontWeight: "800",
        },
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: "#073447",
          fillOpacity: 1,
          scale: 16,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
      });

      marker.addListener("click", () => {
        infoWindowRef.current?.setContent(pointPopup(point, labels.day));
        infoWindowRef.current?.open(map, marker);
      });

      markersRef.current.push(marker);
      return position;
    });

    if (routePath.length > 1) {
      polylineRef.current = new google.maps.Polyline({
        path: routePath,
        geodesic: true,
        strokeColor: "#0e7490",
        strokeOpacity: 0.72,
        strokeWeight: 3,
        map,
      });
    }

    if (points.length === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(11);
    } else {
      map.fitBounds(bounds, 48);
      window.setTimeout(() => {
        const zoom = map.getZoom();
        if (typeof zoom === "number") {
          map.setZoom(Math.min(zoom, 12));
        }
      }, 120);
    }
  }, [labels.day, mapReady, points]);

  const message = mapError
    ? mapError
    : loadingPoints
      ? labels.loading
      : pointError || (!points.length ? labels.unavailable : "");

  return (
    <div className="relative h-[320px] w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 shadow-sm md:h-[380px]">
      <div ref={mapRef} className="h-full w-full" />
      {message && (
        <MapMessage text={message} subtle={!mapError && points.length > 0} />
      )}
      <style>{`
        .gm-style .gm-style-iw {
          padding: 0 !important;
          margin: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
        }
        .gm-style .gm-style-iw-d {
          overflow: visible !important;
          padding: 0 !important;
        }
        .gm-style .gm-ui-hover-effect {
          display: none !important;
        }
      `}</style>
    </div>
  );
}

function buildQueries(item: ItineraryMapItem) {
  const activity = item.activity?.trim() || "";
  const city = item.city?.trim() || "";

  return [
    [activity, city].filter(Boolean).join(", "),
    city,
    activity,
  ].filter(Boolean);
}

function normalizeQuery(query: string) {
  return query.trim().toLowerCase();
}

async function geocode(query: string): Promise<GeocodedLocation | null> {
  const response = await fetch(`/api/cities?q=${encodeURIComponent(query)}`);
  if (!response.ok) return null;

  const json = await response.json().catch(() => null);
  const first = (json?.data || [])[0] as CitySuggestion | undefined;
  const lat = Number(first?.latitude);
  const lng = Number(first?.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    lat,
    lng,
    name: first?.name,
  };
}

function buildPoint(
  item: ItineraryMapItem,
  location: GeocodedLocation,
  dayLabel: string
): GeocodedPoint {
  return {
    ...item,
    lat: location.lat,
    lng: location.lng,
    label:
      item.activity?.trim() ||
      item.city?.trim() ||
      location.name ||
      `${dayLabel} ${item.day}`,
  };
}

function pointPopup(point: GeocodedPoint, dayLabel: string) {
  return `
    <div style="box-sizing:border-box;font-family:Inter,Arial,sans-serif;line-height:1.25;padding:12px;background:white;border:1px solid #c9e6ed;border-radius:14px;width:min(240px,calc(100vw - 64px));max-width:calc(100vw - 64px);box-shadow:0 16px 40px rgba(7,52,71,.14)">
      <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#71717a;margin-bottom:5px">${escapeHtml(dayLabel)} ${point.day}</div>
      <div style="font-weight:800;color:#073447;margin-bottom:6px;overflow-wrap:anywhere">${escapeHtml(point.label)}</div>
      ${point.city ? `<div style="font-size:12px;color:#52525b;margin-bottom:6px">${escapeHtml(point.city)}</div>` : ""}
      ${point.notes ? `<div style="font-size:12px;color:#52525b">${escapeHtml(point.notes)}</div>` : ""}
    </div>
  `;
}

function escapeHtml(value: string) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function MapMessage({ text, subtle = false }: { text: string; subtle?: boolean }) {
  return (
    <div
      className={`absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm font-medium text-zinc-600 ${
        subtle ? "pointer-events-none bg-transparent" : "bg-zinc-100/90"
      }`}
    >
      <span className="rounded-2xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-sm">
        {text}
      </span>
    </div>
  );
}
