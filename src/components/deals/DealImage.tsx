import ResolvedMedia from "@/components/media/ResolvedMedia";
import { assetId } from "@/lib/media/client";
import { useEffect, useRef, useState } from "react";
import { Ticket } from "lucide-react";
import { refreshDealImageUrl } from "@/lib/deals/imageUrls";

type Props = {
  dealId: string;
  src?: string | null;
  alt?: string;
  className?: string;
  /** Rendered when there is no image, or when recovery fails. */
  fallback?: React.ReactNode;
  loading?: "lazy" | "eager";
};

/**
 * Canonical deal image renderer (D4.2).
 *
 * Signed URLs expire. If one fails to load mid-session the component re-signs
 * that deal exactly once and retries; only a second failure degrades to the
 * placeholder. No broken-image icon, no console flooding.
 */
export const DealImage = ({ dealId, src, alt = "", className, fallback, loading = "lazy" }: Props) => {
  const [url, setUrl] = useState<string | null>(src ?? null);
  const retried = useRef(false);

  useEffect(() => {
    retried.current = false;
    setUrl(src ?? null);
  }, [src, dealId]);

  const handleError = async () => {
    if (retried.current) {
      setUrl(null);
      return;
    }
    retried.current = true;
    const next = await refreshDealImageUrl(dealId);
    if (!next) {
      setUrl(null);
      return;
    }
    // The broker can hand back a byte-identical token; a cache-buster forces
    // the browser to actually re-fetch instead of reusing the failed response.
    setUrl(`${next}${next.includes("?") ? "&" : "?"}r=${Date.now()}`);
  };

  if(assetId(src))return <ResolvedMedia module="deals" recordId={dealId} role="cover" src={src} alt={alt} className={className}/>;
  const legacy = url ? <img key={url} src={url} alt={alt} loading={loading} className={`${className??""} object-contain`} onError={handleError} /> : <div className={`grid place-items-center bg-muted text-muted-foreground ${className ?? ""}`}>{fallback ?? <Ticket className="h-8 w-8" />}</div>;
  return <ResolvedMedia module="deals" recordId={dealId} role="cover" alt={alt} className={className} fallback={legacy} />;

};

export default DealImage;
