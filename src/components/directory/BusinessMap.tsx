import { externalEmbedsDisabled } from "@/lib/staging/environment"; // STAGING-ONLY hunk
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    google?: any;
    __lovable_gmaps_loading?: Promise<void>;
    __lovable_gmaps_initMap?: () => void;
  }
}

function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.google?.maps) return Promise.resolve();
  if (window.__lovable_gmaps_loading) return window.__lovable_gmaps_loading;

  const key = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY;
  const channel = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID;
  if (externalEmbedsDisabled()) return Promise.reject(new Error("Maps disabled in staging"));
  if (!key) return Promise.reject(new Error("Google Maps key missing"));

  window.__lovable_gmaps_loading = new Promise<void>((resolve, reject) => {
    window.__lovable_gmaps_initMap = () => resolve();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=__lovable_gmaps_initMap${channel ? `&channel=${channel}` : ""}`;
    s.async = true;
    s.defer = true;
    s.onerror = () => reject(new Error("Failed to load Google Maps"));
    document.head.appendChild(s);
  });
  return window.__lovable_gmaps_loading;
}

export type MapMarker = {
  id: string;
  name: string;
  slug: string;
  lat: number;
  lng: number;
  category?: string | null;
  city?: string | null;
};

export default function BusinessMap({
  markers,
  height = 480,
  onMarkerClick,
  userLocation,
}: {
  markers: MapMarker[];
  height?: number;
  onMarkerClick?: (m: MapMarker) => void;
  userLocation?: { lat: number; lng: number } | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        mapRef.current = new window.google.maps.Map(containerRef.current, {
          center: userLocation ?? { lat: 39.5, lng: -98.35 },
          zoom: userLocation ? 11 : 4,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
        });
        infoRef.current = new window.google.maps.InfoWindow();
        renderMarkers();
        renderUserLocation();
      })
      .catch((err) => console.error(err));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    renderMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  useEffect(() => {
    renderUserLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLocation?.lat, userLocation?.lng]);

  const renderUserLocation = () => {
    if (!mapRef.current || !window.google?.maps) return;
    if (userMarkerRef.current) { userMarkerRef.current.setMap(null); userMarkerRef.current = null; }
    if (!userLocation) return;
    userMarkerRef.current = new window.google.maps.Marker({
      position: userLocation,
      map: mapRef.current,
      title: "Your location",
      zIndex: 9999,
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: "#1a73e8",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeWeight: 3,
      },
    });
    mapRef.current.panTo(userLocation);
    if ((mapRef.current.getZoom() ?? 4) < 10) mapRef.current.setZoom(11);
  };

  const renderMarkers = () => {
    if (!mapRef.current || !window.google?.maps) return;
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    const bounds = new window.google.maps.LatLngBounds();
    let added = 0;
    markers.forEach((m) => {
      if (m.lat == null || m.lng == null || Number.isNaN(m.lat) || Number.isNaN(m.lng)) return;
      const marker = new window.google.maps.Marker({
        position: { lat: m.lat, lng: m.lng },
        map: mapRef.current,
        title: m.name,
      });
      marker.addListener("click", () => {
        infoRef.current?.setContent(
          `<div style="font-family:system-ui;font-size:13px;max-width:220px">
            <div style="font-weight:600;margin-bottom:2px">${escapeHtml(m.name)}</div>
            ${m.category ? `<div style="color:#666;font-size:12px;margin-bottom:6px">${escapeHtml(m.category)}${m.city ? " · " + escapeHtml(m.city) : ""}</div>` : ""}
            <a href="/directory/${encodeURIComponent(m.slug)}" style="color:hsl(var(--primary,16 85% 50%));font-weight:600;text-decoration:none">View listing →</a>
          </div>`
        );
        infoRef.current?.open({ anchor: marker, map: mapRef.current });
        onMarkerClick?.(m);
      });
      markersRef.current.push(marker);
      bounds.extend(marker.getPosition());
      added++;
    });
    if (added > 0 && !userLocation) {
      mapRef.current.fitBounds(bounds, 60);
      if (added === 1) mapRef.current.setZoom(13);
    }
  };

  if (externalEmbedsDisabled()) {
    return (
      <div style={{ height }} className="flex w-full items-center justify-center rounded-2xl border border-border/60 bg-muted/40 text-sm text-muted-foreground" aria-label="Business locations map">
        Map disabled in staging
      </div>
    );
  }
  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-2xl border border-border/60 overflow-hidden bg-muted/40"
      aria-label="Business locations map"
    />
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
