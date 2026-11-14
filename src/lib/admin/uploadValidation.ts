export type UploadKind = "image" | "logo" | "video" | "document" | "thumbnail" | "banner";

export type UploadRule = {
  maxSizeMB: number;
  accept: string[];                  // mime prefixes or exact mimes
  minDimensions?: { w: number; h: number };
  maxDimensions?: { w: number; h: number };
  aspectRatio?: { w: number; h: number; tolerance?: number };
};

export const UPLOAD_RULES: Record<UploadKind, UploadRule> = {
  image:     { maxSizeMB: 8,  accept: ["image/jpeg", "image/png", "image/webp"], minDimensions: { w: 400, h: 300 } },
  logo:      { maxSizeMB: 2,  accept: ["image/png", "image/jpeg", "image/webp"], maxDimensions: { w: 1024, h: 1024 } },
  video:     { maxSizeMB: 200, accept: ["video/mp4", "video/quicktime", "video/webm"] },
  document:  { maxSizeMB: 20, accept: ["application/pdf", "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] },
  thumbnail: { maxSizeMB: 1,  accept: ["image/jpeg", "image/png", "image/webp"], aspectRatio: { w: 16, h: 9, tolerance: 0.1 } },
  banner:    { maxSizeMB: 4,  accept: ["image/jpeg", "image/png", "image/webp"], aspectRatio: { w: 3, h: 1, tolerance: 0.1 }, minDimensions: { w: 1200, h: 400 } },
};

export type ValidationResult =
  | { ok: true; meta: { width?: number; height?: number; size: number; type: string } }
  | { ok: false; reason: string };

const readDimensions = (file: File): Promise<{ w: number; h: number } | null> =>
  new Promise((resolve) => {
    if (!file.type.startsWith("image/")) return resolve(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });

export async function validateUpload(file: File, kind: UploadKind): Promise<ValidationResult> {
  const rule = UPLOAD_RULES[kind];
  if (file.size > rule.maxSizeMB * 1024 * 1024) {
    return { ok: false, reason: `File too large. Max ${rule.maxSizeMB}MB.` };
  }
  const accepted = rule.accept.some((a) => a === file.type || file.type.startsWith(a + "/"));
  if (!accepted) {
    return { ok: false, reason: `Unsupported type "${file.type || "unknown"}". Allowed: ${rule.accept.join(", ")}.` };
  }
  const dims = await readDimensions(file);
  if (rule.minDimensions && dims && (dims.w < rule.minDimensions.w || dims.h < rule.minDimensions.h)) {
    return { ok: false, reason: `Image too small. Minimum ${rule.minDimensions.w}×${rule.minDimensions.h}px.` };
  }
  if (rule.maxDimensions && dims && (dims.w > rule.maxDimensions.w || dims.h > rule.maxDimensions.h)) {
    return { ok: false, reason: `Image too large. Maximum ${rule.maxDimensions.w}×${rule.maxDimensions.h}px.` };
  }
  if (rule.aspectRatio && dims) {
    const target = rule.aspectRatio.w / rule.aspectRatio.h;
    const actual = dims.w / dims.h;
    const tol = rule.aspectRatio.tolerance ?? 0.05;
    if (Math.abs(actual - target) / target > tol) {
      return { ok: false, reason: `Aspect ratio should be ~${rule.aspectRatio.w}:${rule.aspectRatio.h}.` };
    }
  }
  return { ok: true, meta: { width: dims?.w, height: dims?.h, size: file.size, type: file.type } };
}

export async function validateUploads(files: File[], kind: UploadKind) {
  const results = await Promise.all(files.map((f) => validateUpload(f, kind).then((r) => ({ file: f, result: r }))));
  return {
    valid: results.filter((r) => r.result.ok).map((r) => r.file),
    invalid: results.filter((r) => !r.result.ok).map((r) => ({
      file: r.file,
      reason: (r.result as { ok: false; reason: string }).reason,
    })),
  };
}
