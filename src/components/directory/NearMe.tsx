import ResolvedMedia from "@/components/media/ResolvedMedia";
import { PUBLIC_LISTING_STATUSES } from "@/lib/directory/status";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Loader2, MapPin, Navigation, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Fix default marker icons (bundlers don't resolve leaflet asset paths)
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

type Biz = {
  id: string;
  slug: string;
  name: string;
  category: string;
  city: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviews_count: number | null;
  featured: boolean;
  created_at: string;
  cover_image: string | null;
};

type SortKey = "distance" | "rating" | "featured" | "newest";
type Radius = 5 | 10 | 25 | 50;

const CHICAGO: [number, number] = [41.8781, -87.6298];

// Haversine distance in miles
function distMiles(a: [number, number], b: [number, number]) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function NearMe() {
  const [userLoc, setUserLoc] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [radius, setRadius] = useState<Radius>(10);
  const [sort, setSort] = useState<SortKey>("distance");
  const [businesses, setBusinesses] = useState<Biz[]>([]);
  const [loading, setLoading] = useState(true);

  // Load approved businesses with coordinates
  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("businesses")
        .select("id,slug,name,category,city,address,latitude,longitude,rating,reviews_count,featured,created_at,cover_image")
        .in("status", PUBLIC_LISTING_STATUSES)
        .not("latitude", "is", null)
        .not("longitude", "is", null);
      if (error) toast.error("Could not load listings");
      setBusinesses((data as Biz[]) || []);
      setLoading(false);
    })();
  }, []);

  const detect = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported in this browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc([pos.coords.latitude, pos.coords.longitude]);
        setLocating(false);
        toast.success("Location detected");
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || "Could not detect your location");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Auto-prompt on mount
  useEffect(() => {
    detect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const origin = userLoc ?? CHICAGO;

  const withDistance = useMemo(
    () =>
      businesses
        .map((b) => ({
          ...b,
          distance: distMiles(origin, [b.latitude!, b.longitude!]),
        })),
    [businesses, origin]
  );

  const nearby = useMemo(
    () => withDistance.filter((b) => b.distance <= radius),
    [withDistance, radius]
  );

  const sorted = useMemo(() => {
    const arr = [...nearby];
    switch (sort) {
      case "rating":
        return arr.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
      case "featured":
        return arr.sort((a, b) => Number(b.featured) - Number(a.featured) || a.distance - b.distance);
      case "newest":
        return arr.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
      default:
        return arr.sort((a, b) => a.distance - b.distance);
    }
  }, [nearby, sort]);

  return (
    <section className="container py-6 md:py-10">
      <div className="flex flex-col gap-2 mb-6">
        <span className="text-xs font-bold uppercase tracking-widest text-primary">Geolocation</span>
        <h1 className="text-3xl md:text-4xl font-bold text-secondary">Businesses Near Me</h1>
        <p className="text-muted-foreground text-sm md:text-base max-w-2xl">
          Use your location to find trusted desi businesses nearby. Adjust the radius and sort to fit your needs.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 mb-5 p-4 bg-card rounded-2xl border border-border/60 shadow-soft">
        <Button onClick={detect} disabled={locating} variant="hero" size="sm">
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
          {userLoc ? "Update location" : "Detect my location"}
        </Button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Radius</span>
          <Select value={String(radius)} onValueChange={(v) => setRadius(Number(v) as Radius)}>
            <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="5">5 miles</SelectItem>
              <SelectItem value="10">10 miles</SelectItem>
              <SelectItem value="25">25 miles</SelectItem>
              <SelectItem value="50">50 miles</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sort</span>
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="distance">Distance</SelectItem>
              <SelectItem value="rating">Rating</SelectItem>
              <SelectItem value="featured">Featured</SelectItem>
              <SelectItem value="newest">Newest</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Badge variant="secondary" className="ml-auto">
          {sorted.length} listing{sorted.length === 1 ? "" : "s"} within {radius} mi
        </Badge>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Map */}
        <div className="lg:col-span-3 rounded-2xl overflow-hidden border border-border/60 shadow-soft h-[480px] lg:h-[640px]">
          <MapContainer center={origin} zoom={11} className="h-full w-full" scrollWheelZoom>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{y}/{x}.png"
            />
            <Recenter center={origin} />
            {userLoc && (
              <Marker position={userLoc}>
                <Popup>You are here</Popup>
              </Marker>
            )}
            <MarkerClusterGroup chunkedLoading>
              {sorted.map((b) => (
                <Marker key={b.id} position={[b.latitude!, b.longitude!]}>
                  <Popup>
                    <div className="space-y-1">
                      <div className="font-semibold">{b.name}</div>
                      <div className="text-xs text-muted-foreground">{b.category}</div>
                      <div className="text-xs">{b.distance.toFixed(1)} mi away</div>
                      <Link to={`/directory/${b.slug}`} className="text-xs font-semibold text-primary">
                        View details →
                      </Link>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MarkerClusterGroup>
          </MapContainer>
        </div>

        {/* List */}
        <div className="lg:col-span-2 space-y-3 max-h-[640px] overflow-y-auto pr-1">
          {loading && (
            <div className="flex items-center gap-2 text-muted-foreground text-sm p-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading listings...
            </div>
          )}
          {!loading && sorted.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/40 rounded-xl">
              No listings within {radius} miles. Try expanding the radius.
            </div>
          )}
          {sorted.map((b) => (
            <Link
              key={b.id}
              to={`/directory/${b.slug}`}
              className="flex gap-3 p-3 bg-card border border-border/60 rounded-xl hover:shadow-card hover:-translate-y-0.5 transition-smooth"
            >
              {b.cover_image ? (
                <ResolvedMedia module="directory" recordId={b.id} role="cover" src={b.cover_image} alt={b.name} className="h-20 w-20 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="h-20 w-20 rounded-lg bg-muted grid place-items-center shrink-0">
                  <MapPin className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-secondary text-sm truncate">{b.name}</h3>
                  {b.featured && <Badge className="text-[10px]">Featured</Badge>}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 truncate">{b.category}</div>
                <div className="flex items-center gap-3 mt-2 text-xs">
                  <span className="inline-flex items-center gap-1 text-success font-semibold">
                    <Star className="h-3 w-3 fill-current" /> {Number(b.rating ?? 0).toFixed(1)}
                  </span>
                  <span className="text-muted-foreground inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {b.distance.toFixed(1)} mi
                  </span>
                  {b.city && <span className="text-muted-foreground truncate">· {b.city}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
