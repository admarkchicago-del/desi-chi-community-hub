import { useEffect, useState } from "react";
import { Film } from "lucide-react";
import { resolveReelMedia } from "@/lib/reels/api";

/**
 * Small staff-facing poster tile. Resolves a private storage path to a
 * short-lived signed URL (never persisted) and degrades to a neutral
 * placeholder when the object is missing or not readable by this account.
 */
const ReelPoster = ({
  path,
  youtubeId,
  className = "h-24 w-16 rounded-md",
  alt = "",
}: {
  path?: string | null;
  youtubeId?: string | null;
  className?: string;
  alt?: string;
}) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    if (path) {
      resolveReelMedia(path).then((u) => { if (!cancelled) setSrc(u); });
    } else if (youtubeId) {
      setSrc(`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`);
    }
    return () => { cancelled = true; };
  }, [path, youtubeId]);

  return (
    <div className={`relative overflow-hidden bg-muted grid place-items-center ${className}`}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <Film className="h-4 w-4 text-muted-foreground" />
      )}
    </div>
  );
};

export default ReelPoster;
