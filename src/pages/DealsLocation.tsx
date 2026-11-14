import { Navigate, useParams } from "react-router-dom";

const DealsLocation = () => {
  const { city } = useParams();
  return <Navigate to={`/deals/search?city=${encodeURIComponent(city || "")}`} replace />;
};
export default DealsLocation;
