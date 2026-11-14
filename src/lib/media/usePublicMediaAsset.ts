import { useEffect, useState } from "react";
import { deliveryUrl, publicAsset, publicVariant } from "./client";
import type { MediaModule, MediaRole, Variant } from "./policy";

/** Keyed state prevents the previous record's image leaking across navigation. */
export function usePublicMediaAsset(module?: MediaModule, recordId?: string | null, role?: MediaRole, variant: Variant = "card_landscape", enabled = true) {
  const key = `${module}:${recordId}:${role}:${variant}`;
  const [result, setResult] = useState<{ key: string; url: string | null }>();
  useEffect(() => {
    let alive = true;
    if (enabled && module && recordId && role) {
      void (variant === "social_share" ? publicVariant(module, recordId, role, variant) : publicAsset(module, recordId, role)).then(id => {
        if (alive) setResult({ key, url: id ? deliveryUrl(id, variant) : null });
      }).catch(() => { if (alive) setResult({ key, url: null }); });
    }
    return () => { alive = false; };
  }, [enabled, module, recordId, role, variant, key]);
  return enabled && result?.key === key ? result.url : null;
}
