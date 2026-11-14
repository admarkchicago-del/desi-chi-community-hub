/**
 * Deterministic placeholder image pools for classifieds.
 * Used as automatic thumbnails / gallery media when a seeded
 * (or partially-filled) listing has no uploaded photos.
 */

export const PLACEHOLDER_POOLS: Record<string, string[]> = {
  Furniture: [
    "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=1200",
    "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1200",
    "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1200",
    "https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?w=1200",
  ],
  Vehicles: [
    "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200",
    "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200",
    "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1200",
    "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=1200",
  ],
  Rentals: [
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1200",
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200",
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=1200",
  ],
  Jobs: [
    "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1200",
    "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1200",
    "https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=1200",
    "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=1200",
  ],
  Electronics: [
    "https://images.unsplash.com/photo-1592286927505-1def25115481?w=1200",
    "https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=1200",
    "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200",
    "https://images.unsplash.com/photo-1546054454-aa26e2b734c7?w=1200",
  ],
  Services: [
    "https://images.unsplash.com/photo-1567337710282-00832b415979?w=1200",
    "https://images.unsplash.com/photo-1528740561666-dc2479dc08ab?w=1200",
    "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=1200",
    "https://images.unsplash.com/photo-1556909190-eccf4a8bf97a?w=1200",
  ],
  "Tuition / Classes": [
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=1200",
    "https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?w=1200",
    "https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1200",
    "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=1200",
  ],
};

const FALLBACK_POOL = [
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200",
  "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=1200",
  "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200",
];

/** Stable hash so the same seed string maps to the same image set. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Returns a deterministic gallery (default 3 images) for a category + seed. */
export function getPlaceholderGallery(category: string | null | undefined, seed: string, count = 3): string[] {
  const pool = PLACEHOLDER_POOLS[category ?? ""] ?? FALLBACK_POOL;
  const start = hash(seed) % pool.length;
  return Array.from({ length: Math.min(count, pool.length) }, (_, i) => pool[(start + i) % pool.length]);
}

/** Single-image convenience for thumbnails. */
export function getPlaceholderImage(category: string | null | undefined, seed: string): string {
  return getPlaceholderGallery(category, seed, 1)[0];
}
