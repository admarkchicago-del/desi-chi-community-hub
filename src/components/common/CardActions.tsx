import { useEffect, useState } from "react";
import { Heart, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useDealSave } from "@/hooks/useDealEngagement";

type Props = {
  id: string;
  type: string; // e.g. "business", "deal", "event", "job", "article", "video"
  title: string;
  url?: string;
  className?: string;
};

const STORAGE_KEY = "saved_items_v1";

function readStore(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, true>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event("saved-items-changed"));
}

export default function CardActions({ id, type, title, url, className }: Props) {
  const key = `${type}:${id}`;
  const [saved, setSaved] = useState(false);

  // Deals are persisted server-side (D3); every other type still uses the
  // lightweight local list until it gets its own canonical store.
  const isDeal = type === "deal";
  const dealSave = useDealSave(isDeal ? id : null);

  useEffect(() => {
    if (isDeal) return;
    const sync = () => setSaved(!!readStore()[key]);
    sync();
    window.addEventListener("saved-items-changed", sync);
    return () => window.removeEventListener("saved-items-changed", sync);
  }, [key, isDeal]);

  const isSaved = isDeal ? dealSave.saved : saved;

  const toggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isDeal) {
      if (!dealSave.canSave) {
        toast.error("Sign in to save this deal");
        return;
      }
      try {
        const next = await dealSave.toggle();
        toast.success(next ? "Saved" : "Removed from saved");
      } catch (err: any) {
        toast.error(err?.message || "Could not save this deal");
      }
      return;
    }

    const store = readStore();
    if (store[key]) {
      delete store[key];
      toast.success("Removed from saved");
    } else {
      store[key] = true;
      toast.success("Saved");
    }
    writeStore(store);
  };


  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");
    const shareData = { title, url: shareUrl };
    try {
      if (typeof navigator !== "undefined" && (navigator as any).share) {
        await (navigator as any).share(shareData);
        return;
      }
    } catch {
      // user cancelled or share failed; fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied");
    } catch {
      toast.error("Could not share");
    }
  };

  return (
    <div className={cn("absolute top-2 right-2 flex gap-1.5 z-10", className)}>
      <button
        aria-label={isSaved ? "Unsave" : "Save"}
        onClick={toggleSave}
        className="h-9 w-9 grid place-items-center rounded-full bg-background/95 backdrop-blur shadow-soft hover:bg-primary hover:text-primary-foreground transition-smooth"
      >
        <Heart className={cn("h-4 w-4", isSaved && "fill-primary text-primary")} />
      </button>
      <button
        aria-label="Share"
        onClick={handleShare}
        className="h-9 w-9 grid place-items-center rounded-full bg-background/95 backdrop-blur shadow-soft hover:bg-primary hover:text-primary-foreground transition-smooth"
      >
        <Share2 className="h-4 w-4" />
      </button>
    </div>
  );
}
