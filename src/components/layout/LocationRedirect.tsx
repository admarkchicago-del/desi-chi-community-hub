import { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import { stateFromSlug } from "@/lib/usStates";
import { useUserLocation, buildLabel } from "@/hooks/useUserLocation";

/**
 * Generic landing page used for per-section per-state URLs such as
 *   /jobs/location/texas, /deals/location/california, /events/location/new-york
 *
 * It looks up the state slug, persists it in the shared user-location store,
 * and forwards to the section root (with ?state=CC) so the existing section
 * page filters correctly and the choice carries to every other section.
 */
type Props = { section: string };

const LocationRedirect = ({ section }: Props) => {
  const { state: slug } = useParams();
  const { setLocation } = useUserLocation();
  const found = stateFromSlug(slug);

  useEffect(() => {
    if (found) {
      setLocation({
        state: found.code,
        city: "all",
        label: buildLabel(found.code, "all"),
      });
    }
  }, [found, setLocation]);

  if (!found) return <Navigate to={section} replace />;
  return <Navigate to={`${section}?state=${found.code}`} replace />;
};

export default LocationRedirect;
