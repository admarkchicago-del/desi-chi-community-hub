import { Navigate, useParams } from "react-router-dom";

const DealsCategory = () => {
  const { slug } = useParams();
  return <Navigate to={`/deals/search?category=${encodeURIComponent(slug || "")}`} replace />;
};
export default DealsCategory;
