"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

let googleMapsPromise: Promise<void> | null = null;

type MapPoint = {
  id: string;
  tripId: number;
  title: string;
  tripName: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  travelers: number;
  lat: number;
  lng: number;
};

type TripCity = {
  name?: string;
  country?: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
};

type TripMapTrip = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  travelers: number;
  latitude?: string | number | null;
  longitude?: string | number | null;
  cities?: TripCity[];
};

type MapLabels = {
  days: string;
  travelers: string;
  open: string;
  clusterTitle: string;
};

function loadGoogleMaps() {
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      if (typeof window !== "undefined" && window.google?.maps) {
        resolve();
        return;
      }

      if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY) {
        reject(new Error("Missing Google Maps API key"));
        return;
      }

      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY}`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Google Maps failed to load"));
      document.head.appendChild(script);
    });
  }

  return googleMapsPromise;
}

export default function TripsMap({
  trips,
  heightClass = "h-[360px] xl:h-[400px]",
}: {
  trips: TripMapTrip[];
  heightClass?: string;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const router = useRouter();
  const params = useParams();
  const locale = params?.locale === "es" ? "es" : "en";
  const labels = useMemo<MapLabels>(
    () =>
      locale === "es"
        ? {
            days: "días",
            travelers: "viajeros",
            open: "Abrir viaje",
            clusterTitle: "viajes",
          }
        : {
            days: "days",
            travelers: "travelers",
            open: "Open trip",
            clusterTitle: "trips",
          },
    [locale]
  );

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (!mapRef.current?.contains(event.target as Node)) {
        infoWindowRef.current?.close();
      }
    };

    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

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
          disableDefaultUI: true,
          styles: mapStyles,
        });
        setMapReady(true);
      })
      .catch(() => {
        mapInstance.current = null;
        setMapError("Google Maps could not be loaded.");
      });
  }, []);

  useEffect(() => {
    if (!mapReady || !mapInstance.current) return;

    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
    infoWindowRef.current?.close();

    const points = (trips || []).flatMap((trip) => {
      const tripPoints: MapPoint[] = [];

      const hasMainCoordinates =
        trip.latitude !== null &&
        trip.latitude !== undefined &&
        trip.longitude !== null &&
        trip.longitude !== undefined &&
        trip.latitude !== "" &&
        trip.longitude !== "";
      const mainLat = Number(trip.latitude);
      const mainLng = Number(trip.longitude);
      if (
        hasMainCoordinates &&
        Number.isFinite(mainLat) &&
        Number.isFinite(mainLng)
      ) {
        tripPoints.push({
          id: `${trip.id}-main`,
          tripId: trip.id,
          title: trip.name,
          tripName: trip.name,
          startDate: trip.startDate,
          endDate: trip.endDate,
          durationDays: trip.durationDays,
          travelers: trip.travelers,
          lat: mainLat,
          lng: mainLng,
        });
      }

      const cities = Array.isArray(trip.cities) ? trip.cities : [];
      cities.forEach((city, index: number) => {
        if (
          city.latitude === null ||
          city.latitude === undefined ||
          city.longitude === null ||
          city.longitude === undefined ||
          city.latitude === "" ||
          city.longitude === ""
        ) {
          return;
        }

        const lat = Number(city.latitude);
        const lng = Number(city.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const cityTitle = city.name || trip.name;

        tripPoints.push({
          id: `${trip.id}-city-${index}`,
          tripId: trip.id,
          title: city.country ? `${cityTitle}, ${city.country}` : cityTitle,
          tripName: trip.name,
          startDate: trip.startDate,
          endDate: trip.endDate,
          durationDays: trip.durationDays,
          travelers: trip.travelers,
          lat,
          lng,
        });
      });

      return tripPoints;
    });

    if (!points.length) {
      mapInstance.current.setCenter({ lat: 20, lng: 0 });
      mapInstance.current.setZoom(2);
      return;
    }

    const infoWindow = new google.maps.InfoWindow({
      maxWidth: Math.max(180, Math.min(240, window.innerWidth - 56)),
    });
    infoWindowRef.current = infoWindow;

    google.maps.event.clearListeners(mapInstance.current, "click");
    google.maps.event.addListener(mapInstance.current, "click", () => {
      infoWindow.close();
    });

    const bounds = new google.maps.LatLngBounds();

    const clusters = clusterPoints(points);

    clusters.forEach((cluster) => {
      const point = cluster.points[0];
      const isCluster = cluster.points.length > 1;
      const position = { lat: cluster.lat, lng: cluster.lng };

      cluster.points.forEach((clusterPoint) =>
        bounds.extend({ lat: clusterPoint.lat, lng: clusterPoint.lng })
      );

      const marker = new google.maps.Marker({
        position,
        map: mapInstance.current!,
        title: isCluster
          ? `${cluster.points.length} ${labels.clusterTitle}`
          : point.title,
        icon: isCluster
          ? {
              url: clusterIcon(cluster.points.length),
              scaledSize: new google.maps.Size(42, 42),
              anchor: new google.maps.Point(21, 21),
            }
          : {
              url: "/icon_blue.png",
              scaledSize: new google.maps.Size(32, 32),
              anchor: new google.maps.Point(16, 32),
            },
      });

      marker.addListener("click", (event: google.maps.MapMouseEvent) => {
        event?.domEvent?.stopPropagation?.();
        infoWindow.setContent(
          isCluster
            ? clusterPopup(cluster.points, labels, locale)
            : pointPopup(point, labels, locale)
        );
        infoWindow.open(mapInstance.current!, marker);
        mapInstance.current!.panTo(position);
        if (window.innerWidth < 640) {
          window.setTimeout(() => mapInstance.current?.panBy(0, -70), 120);
        }

        google.maps.event.addListenerOnce(infoWindow, "domready", () => {
          cluster.points.forEach((clusterPoint) => {
            const title = document.getElementById(`trip-${clusterPoint.id}`);
            if (title) {
              title.onclick = () =>
                router.push(`/${locale}/dashboard/trip/${clusterPoint.tripId}/main`);
            }
          });
        });
      });

      markersRef.current.push(marker);
    });

    if (points.length === 1) {
      mapInstance.current.setCenter(bounds.getCenter());
      mapInstance.current.setZoom(4);
    } else {
      mapInstance.current.fitBounds(bounds);
      mapInstance.current.setZoom(Math.min(mapInstance.current.getZoom()!, 4));
    }
  }, [mapReady, trips, router, locale, labels]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 shadow-sm ${heightClass}`}
    >
      {!process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm text-zinc-600">
          Add NEXT_PUBLIC_GOOGLE_MAPS_KEY to render the destinations map.
        </div>
      )}
      {mapError && process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm text-zinc-600">
          {mapError}
        </div>
      )}
      <div ref={mapRef} className="h-full w-full" />
      <style>{`
        .gm-style .gm-style-iw {
          padding: 0 !important;
          margin: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
        }
        .gm-style .gm-style-iw-d {
          max-width: calc(100vw - 56px) !important;
          overflow: visible !important;
          padding: 0 !important;
        }
        .gm-style .gm-style-iw-c {
          max-width: calc(100vw - 56px) !important;
        }
        .gm-style .gm-style-iw-c::after,
        .gm-ui-hover-effect {
          display: none !important;
        }
      `}</style>
    </div>
  );
}

function pointPopup(
  point: MapPoint,
  labels: { days: string; travelers: string; open: string },
  locale: string
) {
  const start = new Date(point.startDate).toLocaleDateString(
    locale === "es" ? "es-ES" : "en-US"
  );
  const end = new Date(point.endDate).toLocaleDateString(
    locale === "es" ? "es-ES" : "en-US"
  );

  return `
    <div style="box-sizing:border-box;font-family:Inter,Arial,sans-serif;line-height:1.25;padding:12px;background:white;border:1px solid #c9e6ed;border-radius:14px;width:min(220px,calc(100vw - 64px));max-width:calc(100vw - 64px);box-shadow:0 16px 40px rgba(7,52,71,.14)">
      <button id="trip-${point.id}" style="font:inherit;font-weight:800;margin:0 0 8px 0;color:#073447;cursor:pointer;background:none;border:0;padding:0;text-align:left;max-width:100%;overflow-wrap:anywhere">
        ${escapeHtml(point.title)}
      </button>
      <div style="font-size:12px;color:#52525b;margin:0 0 5px 0">${escapeHtml(point.tripName)}</div>
      <div style="font-size:12px;color:#52525b;margin:0 0 10px 0">${start} - ${end}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <span style="border-radius:999px;background:#e6f7fb;padding:5px 8px;font-size:11px;font-weight:700;color:#073447">${point.durationDays || "-"} ${labels.days}</span>
        <span style="border-radius:999px;background:#e6f7fb;padding:5px 8px;font-size:11px;font-weight:700;color:#073447">${point.travelers || 1} ${labels.travelers}</span>
      </div>
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#0e7490">${labels.open}</div>
    </div>
  `;
}

function clusterPopup(
  points: MapPoint[],
  labels: { open: string },
  locale: string
) {
  const list = points
    .slice(0, 5)
    .map((point) => {
      const start = new Date(point.startDate).toLocaleDateString(
        locale === "es" ? "es-ES" : "en-US",
        { day: "2-digit", month: "short" }
      );

      return `
        <button id="trip-${point.id}" style="display:block;width:100%;border:0;background:#e6f7fb;border-radius:10px;padding:9px 10px;margin-top:7px;text-align:left;cursor:pointer">
          <strong style="display:block;font-size:12px;color:#073447;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(point.title)}</strong>
          <span style="display:block;margin-top:2px;font-size:11px;color:#52525b">${start} · ${labels.open}</span>
        </button>
      `;
    })
    .join("");

  return `
    <div style="box-sizing:border-box;font-family:Inter,Arial,sans-serif;line-height:1.25;padding:12px;background:white;border:1px solid #c9e6ed;border-radius:14px;width:min(230px,calc(100vw - 64px));max-width:calc(100vw - 64px);box-shadow:0 16px 40px rgba(7,52,71,.14)">
      <div style="font-weight:800;color:#073447">${points.length} ${locale === "es" ? "destinos" : "destinations"}</div>
      ${list}
    </div>
  `;
}

function clusterPoints(points: MapPoint[]) {
  const buckets: MapPoint[][] = [];
  const threshold = points.length > 18 ? 64 : points.length > 8 ? 56 : 48;
  const zoom = 4;

  points.forEach((point) => {
    const projectedPoint = projectPoint(point, zoom);
    const bucket = buckets.find((items) => {
      const center = getProjectedCenter(items, zoom);
      return distanceBetween(center, projectedPoint) <= threshold;
    });

    if (bucket) {
      bucket.push(point);
    } else {
      buckets.push([point]);
    }
  });

  return buckets.map((bucket) => ({
    points: bucket,
    lat: bucket.reduce((sum, point) => sum + point.lat, 0) / bucket.length,
    lng: bucket.reduce((sum, point) => sum + point.lng, 0) / bucket.length,
  }));
}

function projectPoint(point: { lat: number; lng: number }, zoom: number) {
  const sin = Math.sin((point.lat * Math.PI) / 180);
  const scale = 256 * 2 ** zoom;
  const x = ((point.lng + 180) / 360) * scale;
  const y =
    (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;

  return { x, y };
}

function getProjectedCenter(points: MapPoint[], zoom: number) {
  const projected = points.map((point) => projectPoint(point, zoom));

  return {
    x: projected.reduce((sum, point) => sum + point.x, 0) / projected.length,
    y: projected.reduce((sum, point) => sum + point.y, 0) / projected.length,
  };
}

function distanceBetween(
  first: { x: number; y: number },
  second: { x: number; y: number }
) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function clusterIcon(count: number) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="42" height="42" viewBox="0 0 42 42">
      <circle cx="21" cy="21" r="19" fill="#073447"/>
      <circle cx="21" cy="21" r="15" fill="#0e7490" stroke="#ffffff" stroke-width="2"/>
      <text x="21" y="26" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#ffffff">${count}</text>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function escapeHtml(value: string) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
