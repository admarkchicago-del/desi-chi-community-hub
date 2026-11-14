import { useMemo, useState } from "react";
import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import {
  UploadCloud, ArrowLeft, ArrowRight, Loader2, CheckCircle2, FileSpreadsheet,
  AlertTriangle, Download, RefreshCw,
} from "lucide-react";

type FieldType = "text" | "email" | "phone" | "url" | "image_url" | "date" | "number" | "slug";

export type ModuleConfig = {
  key: string;
  label: string;
  table: string;
  group?: string;
  fields: { key: string; label: string; required?: boolean; type?: FieldType }[];
  /** Primary unique key used for DB dedupe (e.g. slug). */
  dedupeKey?: string;
  /** Additional unique-by-display fields for soft duplicate detection within file + DB
   *  (e.g. business name, event title). Case-insensitive. */
  extraDedupeFields?: string[];
  transform?: (row: Record<string, any>) => Record<string, any>;
  statusOptions?: { value: string; label: string }[];
  /** Tables that don't have a status column. */
  noStatus?: boolean;
  /** Defaults merged into every row before insert. */
  presets?: Record<string, any>;
  /** Cross-field validators run per row. Return error messages or empty array. */
  rowValidators?: ((row: Record<string, any>) => { field?: string; msg: string }[])[];
};

const DEFAULT_STATUSES = [
  { value: "draft", label: "Draft (not visible)" },
  { value: "pending", label: "Pending review" },
  { value: "active", label: "Active / Published" },
];

export const IMPORT_MODULES: ModuleConfig[] = [
  // -------- Core content --------
  {
    key: "businesses", label: "Directory / Businesses", table: "businesses", group: "Directory", dedupeKey: "slug", extraDedupeFields: ["name"], rowValidators: [addressValidator],
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "category", label: "Category slug", type: "slug" },
      { key: "subcategory", label: "Subcategory slug", type: "slug" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "address", label: "Address" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "email", label: "Email", type: "email" },
      { key: "website", label: "Website", type: "url" },
      { key: "logo", label: "Logo URL", type: "image_url" },
    ],
  },
  {
    key: "businesses_restaurants", label: "Restaurants", table: "businesses", group: "Directory", dedupeKey: "slug", extraDedupeFields: ["name"], rowValidators: [addressValidator],
    presets: { category: "restaurants" },
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "subcategory", label: "Cuisine / subcategory", type: "slug" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "address", label: "Address" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "website", label: "Website", type: "url" },
      { key: "price_range", label: "Price range ($, $$, $$$)" },
    ],
  },
  {
    key: "businesses_religious", label: "Religious institutions", table: "businesses", group: "Directory", dedupeKey: "slug", extraDedupeFields: ["name"], rowValidators: [addressValidator],
    presets: { category: "religious-institutions" },
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "subcategory", label: "Tradition / subcategory", type: "slug" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "address", label: "Address" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "website", label: "Website", type: "url" },
    ],
  },
  {
    key: "businesses_community", label: "Community organizations", table: "businesses", group: "Directory", dedupeKey: "slug", extraDedupeFields: ["name"], rowValidators: [addressValidator],
    presets: { category: "community-organizations" },
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "subcategory", label: "Subcategory", type: "slug" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "address", label: "Address" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "email", label: "Email", type: "email" },
      { key: "website", label: "Website", type: "url" },
    ],
  },
  {
    key: "sponsors", label: "Sponsors", table: "businesses", group: "Directory", dedupeKey: "slug", extraDedupeFields: ["name"],
    presets: { plan: "sponsored", featured: true },
    fields: [
      { key: "name", label: "Sponsor name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Tagline / description" },
      { key: "category", label: "Category slug", type: "slug" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "email", label: "Contact email", type: "email" },
      { key: "website", label: "Website", type: "url" },
      { key: "logo", label: "Logo URL", type: "image_url" },
    ],
  },

  // -------- Events --------
  {
    key: "events", label: "Events", table: "events", group: "Events", dedupeKey: "slug", extraDedupeFields: ["title"], rowValidators: [eventDateValidator],
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "starts_at", label: "Starts at", type: "date" },
      { key: "ends_at", label: "Ends at", type: "date" },
      { key: "city", label: "City" },
      { key: "venue_name", label: "Venue name" },
      { key: "category_slug", label: "Category slug", type: "slug" },
    ],
  },
  {
    key: "event_venues", label: "Venues", table: "event_venues", group: "Events", dedupeKey: "slug", noStatus: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "address", label: "Address" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "zip", label: "ZIP" },
      { key: "capacity", label: "Capacity", type: "number" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "website", label: "Website", type: "url" },
      { key: "email", label: "Email", type: "email" },
    ],
  },

  // -------- Deals / Jobs / Marketplace --------
  {
    key: "deals", label: "Deals", table: "deals", group: "Commerce", dedupeKey: "slug", extraDedupeFields: ["title"], rowValidators: [expiredDealValidator],
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "discount_label", label: "Discount label" },
      { key: "category_slug", label: "Category slug", type: "slug" },
      { key: "city", label: "City" },
      { key: "deal_type", label: "Deal type" },
    ],
  },
  {
    key: "jobs", label: "Jobs", table: "jobs", group: "Commerce", dedupeKey: "slug", extraDedupeFields: ["title"],
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "category_slug", label: "Category slug", type: "slug" },
      { key: "employment_type", label: "Employment type" },
    ],
  },
  {
    key: "employers", label: "Employers", table: "employers", group: "Commerce", dedupeKey: "slug", noStatus: true,
    fields: [
      { key: "name", label: "Company name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "about", label: "About" },
      { key: "logo", label: "Logo URL", type: "image_url" },
      { key: "website", label: "Website", type: "url" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone", type: "phone" },
    ],
  },
  {
    key: "classifieds_listings", label: "Marketplace listings", table: "classifieds_listings", group: "Commerce", dedupeKey: "slug",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "description", label: "Description" },
      { key: "price_cents", label: "Price (cents)", type: "number" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "category_slug", label: "Category slug", type: "slug" },
    ],
  },

  // -------- Media --------
  {
    key: "news_articles", label: "News articles", table: "news_articles", group: "Media", dedupeKey: "slug",
    statusOptions: [
      { value: "draft", label: "Draft (unpublished)" },
      { value: "published", label: "Publish now" },
    ],
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "excerpt", label: "Excerpt" },
      { key: "body", label: "Body" },
      { key: "author", label: "Author" },
      { key: "category", label: "Category" },
    ],
  },
  {
    key: "videos", label: "Videos / Reels metadata", table: "videos", group: "Media", dedupeKey: "youtube_id",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "youtube_id", label: "YouTube ID" },
      { key: "url", label: "Video URL", type: "url" },
      { key: "thumbnail", label: "Thumbnail URL", type: "image_url" },
      { key: "description", label: "Description" },
      { key: "category", label: "Category" },
      { key: "channel_name", label: "Channel name" },
      { key: "channel_id", label: "Channel ID" },
      { key: "duration_seconds", label: "Duration (seconds)", type: "number" },
      { key: "published_at", label: "Published at", type: "date" },
      { key: "location", label: "Location" },
    ],
  },

  // -------- Operations --------
  {
    key: "crm_contacts", label: "CRM contacts", table: "crm_contacts", group: "Operations", dedupeKey: "email", noStatus: true,
    fields: [
      { key: "organization", label: "Organization", required: true },
      { key: "contact_name", label: "Contact name" },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "email", label: "Email", type: "email" },
      { key: "city", label: "City" },
      { key: "category", label: "Category" },
      { key: "notes", label: "Notes" },
    ],
  },
  {
    key: "cities", label: "Cities", table: "cities", group: "Operations", dedupeKey: "slug", noStatus: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true, type: "slug" },
      { key: "state", label: "State", required: true },
      { key: "metro", label: "Metro" },
      { key: "latitude", label: "Latitude", type: "number" },
      { key: "longitude", label: "Longitude", type: "number" },
    ],
  },
];

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_PHONE = /^[+\d][\d\s().-]{6,}$/;
const RE_URL = /^https?:\/\/[^\s]+$/i;
const RE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMG_EXT = /\.(jpg|jpeg|png|gif|webp|svg|avif|bmp)(\?.*)?$/i;

function validateValue(v: any, type?: FieldType): string | null {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  switch (type) {
    case "email": return RE_EMAIL.test(s) ? null : "invalid email";
    case "phone": return RE_PHONE.test(s) ? null : "invalid phone";
    case "url": return RE_URL.test(s) ? null : "invalid URL (must start with http/https)";
    case "image_url":
      if (!RE_URL.test(s)) return "invalid image URL (must start with http/https)";
      if (!IMG_EXT.test(s)) return "image URL doesn't end in a known image extension";
      return null;
    case "slug": return RE_SLUG.test(s) ? null : "invalid slug (lowercase, dashes only)";
    case "date": return isNaN(new Date(s).getTime()) ? "invalid date" : null;
    case "number": return isNaN(Number(s)) ? "invalid number" : null;
    default: return null;
  }
}

// Module-level cross-field validators
function addressValidator(row: Record<string, any>) {
  const out: { field?: string; msg: string }[] = [];
  const hasAny = ["address", "city", "state"].some((k) => row[k]);
  if (hasAny) {
    if (!row.address) out.push({ field: "address", msg: "incomplete address (street missing)" });
    if (!row.city) out.push({ field: "city", msg: "incomplete address (city missing)" });
  }
  if (!row.city && (row.address || row.state)) {
    out.push({ field: "city", msg: "missing city" });
  }
  if (row.address && !row.category && !row.category_slug) {
    out.push({ field: "category", msg: "missing category" });
  }
  return out;
}
function expiredDealValidator(row: Record<string, any>) {
  const out: { field?: string; msg: string }[] = [];
  if (row.ends_at) {
    const d = new Date(row.ends_at);
    if (!isNaN(d.getTime()) && d.getTime() < Date.now()) {
      out.push({ field: "ends_at", msg: "deal has already expired" });
    }
  }
  return out;
}
function eventDateValidator(row: Record<string, any>) {
  const out: { field?: string; msg: string }[] = [];
  if (!row.starts_at) out.push({ field: "starts_at", msg: "event needs a start date" });
  if (row.starts_at && row.ends_at) {
    const s = new Date(row.starts_at).getTime();
    const e = new Date(row.ends_at).getTime();
    if (!isNaN(s) && !isNaN(e) && e < s) out.push({ field: "ends_at", msg: "event end is before start" });
  }
  return out;
}

type Step = 1 | 2 | 3 | 4 | 5 | 6;

type RowError = { row: number; field?: string; msg: string };

const STEP_LABELS = ["Module", "Upload", "Map fields", "Validate", "Preview", "Done"];

export default function CsvImportWizard({
  onDone,
  inputMode = "file",
}: {
  onDone?: () => void;
  inputMode?: "file" | "paste";
}) {
  const [step, setStep] = useState<Step>(1);
  const [moduleKey, setModuleKey] = useState(IMPORT_MODULES[0].key);
  const cfg = useMemo(() => IMPORT_MODULES.find((m) => m.key === moduleKey)!, [moduleKey]);
  const statusOpts = cfg.statusOptions || DEFAULT_STATUSES;
  const [file, setFile] = useState<File | null>(null);
  const [pastedCsv, setPastedCsv] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [dedupe, setDedupe] = useState(true);
  const [importName, setImportName] = useState("");
  const [importStatus, setImportStatus] = useState<string>(statusOpts[0].value);
  const [importing, setImporting] = useState(false);
  const [dbDuplicates, setDbDuplicates] = useState<Set<string>>(new Set());
  const [dbDupNames, setDbDupNames] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<{ inserted: number; skipped: number; duplicates: number; errors: RowError[] } | null>(null);

  const autoMap = (hdrs: string[]) => {
    const auto: Record<string, string> = {};
    cfg.fields.forEach((f) => {
      const match = hdrs.find((h) => h.toLowerCase().replace(/[\s_-]/g, "") === f.key.toLowerCase().replace(/[\s_-]/g, ""));
      if (match) auto[f.key] = match;
    });
    return auto;
  };

  const ingestParsed = (data: any[], hdrs: string[]) => {
    setHeaders(hdrs);
    setRows(data);
    setMapping(autoMap(hdrs));
  };

  const parseFile = (f: File) =>
    new Promise<void>((resolve, reject) => {
      Papa.parse(f, {
        header: true, skipEmptyLines: true,
        complete: (res) => {
          ingestParsed((res.data as any[]).filter(Boolean), res.meta.fields || []);
          resolve();
        },
        error: reject,
      });
    });

  const onFile = async (f: File | null) => {
    setFile(f); setHeaders([]); setRows([]); setMapping({}); setResult(null);
    if (f) try { await parseFile(f); if (!importName) setImportName(f.name.replace(/\.csv$/i, "")); } catch (e: any) { toast.error(e.message); }
  };

  const onPaste = (text: string) => {
    setPastedCsv(text); setResult(null);
    if (!text.trim()) { setRows([]); setHeaders([]); return; }
    const res = Papa.parse(text, { header: true, skipEmptyLines: true });
    ingestParsed((res.data as any[]).filter(Boolean), res.meta.fields || []);
  };

  const next = () => setStep((s) => Math.min(6, s + 1) as Step);
  const back = () => setStep((s) => Math.max(1, s - 1) as Step);

  const canNextFrom2 = rows.length > 0; // upload step
  const missingRequired = cfg.fields.filter((f) => f.required && !mapping[f.key]).map((f) => f.label);
  const canNextFrom3 = missingRequired.length === 0;

  // Validation: required, type, in-file dupes, soft dupes (extra fields), row-level validators
  const { validationErrors, dupeKeys, extraDupeKeys } = useMemo(() => {
    const errs: RowError[] = [];
    const seen = new Map<string, number>();
    const seenExtras: Record<string, Map<string, number>> = {};
    (cfg.extraDedupeFields || []).forEach((f) => { seenExtras[f] = new Map(); });

    rows.forEach((r, i) => {
      const mapped: Record<string, any> = {};
      cfg.fields.forEach((f) => {
        const raw = r[mapping[f.key]];
        mapped[f.key] = raw;
        if (f.required && (raw == null || String(raw).trim() === "")) {
          errs.push({ row: i + 2, field: f.label, msg: "missing required value" });
        }
        const msg = validateValue(raw, f.type);
        if (msg) errs.push({ row: i + 2, field: f.label, msg });
      });

      // primary dedupe key (within file)
      if (cfg.dedupeKey && mapping[cfg.dedupeKey]) {
        const k = r[mapping[cfg.dedupeKey]];
        if (k) {
          if (seen.has(k)) errs.push({ row: i + 2, field: cfg.dedupeKey, msg: `duplicate within file (also on row ${seen.get(k)})` });
          else seen.set(k, i + 2);
        }
      }

      // soft dedupe by display fields (e.g. business name, event title, job title)
      (cfg.extraDedupeFields || []).forEach((f) => {
        const v = mapped[f];
        if (!v) return;
        const norm = String(v).trim().toLowerCase();
        const m = seenExtras[f];
        if (m.has(norm)) errs.push({ row: i + 2, field: f, msg: `duplicate ${f} within file (also on row ${m.get(norm)})` });
        else m.set(norm, i + 2);
      });

      // row-level validators (address, dates, expired deals)
      (cfg.rowValidators || []).forEach((fn) => {
        fn(mapped).forEach((e) => errs.push({ row: i + 2, ...e }));
      });
    });
    const extras: Record<string, string[]> = {};
    Object.entries(seenExtras).forEach(([f, m]) => { extras[f] = Array.from(m.keys()); });
    return { validationErrors: errs, dupeKeys: Array.from(seen.keys()), extraDupeKeys: extras };
  }, [rows, mapping, cfg]);

  // Look up potential DB duplicates whenever the user enters the validate step
  const checkDbDuplicates = async () => {
    setDbDuplicates(new Set());
    setDbDupNames(new Set());
    if (cfg.dedupeKey && dupeKeys.length) {
      const { data } = await (supabase.from(cfg.table as any) as any).select(cfg.dedupeKey).in(cfg.dedupeKey, dupeKeys);
      setDbDuplicates(new Set(((data as any[]) || []).map((d) => d[cfg.dedupeKey!])));
    }
    for (const f of cfg.extraDedupeFields || []) {
      const keys = extraDupeKeys[f] || [];
      if (!keys.length) continue;
      const { data } = await (supabase.from(cfg.table as any) as any).select(f).in(f, keys);
      const found = ((data as any[]) || []).map((d) => String(d[f] ?? "").toLowerCase()).filter(Boolean);
      setDbDupNames((prev) => new Set([...prev, ...found]));
    }
  };

  const previewRows = useMemo(
    () => rows.slice(0, 10).map((r) => Object.fromEntries(cfg.fields.map((f) => [f.key, r[mapping[f.key]] ?? null]))),
    [rows, mapping, cfg]
  );

  const downloadErrorCsv = (errs: RowError[]) => {
    const header = "row,field,message\n";
    const body = errs.map((e) => `${e.row},"${e.field || ""}","${e.msg.replace(/"/g, '""')}"`).join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `import-errors-${cfg.key}-${Date.now()}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const runImport = async () => {
    setImporting(true);
    const { data: u } = await supabase.auth.getUser();
    const jobName = importName?.trim() || `${cfg.label} · ${new Date().toLocaleString()}`;
    const { data: job } = await (supabase.from("import_jobs") as any).insert({
      module: cfg.key, source: inputMode === "paste" ? "paste" : "csv", status: "processing",
      total_rows: rows.length,
      mapping: { name: jobName, mapping, headers, file_name: file?.name, import_status: importStatus },
      created_by: u.user?.id ?? null,
    }).select().single();

    let existing = new Set<string>();
    if (dedupe && cfg.dedupeKey && mapping[cfg.dedupeKey]) {
      const keys = rows.map((r) => r[mapping[cfg.dedupeKey!]]).filter(Boolean);
      if (keys.length) {
        const { data: dupes } = await (supabase.from(cfg.table as any) as any).select(cfg.dedupeKey).in(cfg.dedupeKey, keys);
        existing = new Set(((dupes as any[]) || []).map((d) => d[cfg.dedupeKey!]));
      }
    }
    const existingExtras: Record<string, Set<string>> = {};
    if (dedupe) {
      for (const f of cfg.extraDedupeFields || []) {
        const keys = rows.map((r) => r[mapping[f]]).filter(Boolean);
        if (!keys.length) continue;
        const { data } = await (supabase.from(cfg.table as any) as any).select(f).in(f, keys);
        existingExtras[f] = new Set(((data as any[]) || []).map((d) => String(d[f] ?? "").toLowerCase()));
      }
    }

    const errors: RowError[] = [...validationErrors];
    let inserted = 0, skipped = 0, duplicates = 0;
    const batch: any[] = [];

    rows.forEach((r, i) => {
      const rowErrs = validationErrors.filter((e) => e.row === i + 2);
      if (rowErrs.length) { return; }
      const mapped: any = {};
      cfg.fields.forEach((f) => { const v = r[mapping[f.key]]; if (v !== undefined && v !== "") mapped[f.key] = v; });

      if (dedupe && cfg.dedupeKey && existing.has(mapped[cfg.dedupeKey])) { duplicates++; skipped++; return; }
      let extraDup = false;
      for (const f of cfg.extraDedupeFields || []) {
        const v = mapped[f];
        if (v && existingExtras[f]?.has(String(v).toLowerCase())) { extraDup = true; break; }
      }
      if (dedupe && extraDup) { duplicates++; skipped++; return; }

      if (cfg.key === "news_articles") {
        if (importStatus === "published") mapped.published_at = mapped.published_at || new Date().toISOString();
      } else if (!cfg.noStatus) {
        mapped.status = importStatus;
      }
      if (cfg.presets) Object.assign(mapped, { ...cfg.presets, ...mapped });
      if (cfg.transform) Object.assign(mapped, cfg.transform(mapped));
      batch.push({ idx: i, payload: mapped });
    });

    const chunk = 200;
    for (let i = 0; i < batch.length; i += chunk) {
      const slice = batch.slice(i, i + chunk);
      const { error } = await (supabase.from(cfg.table as any) as any).insert(slice.map((b) => b.payload));
      if (error) slice.forEach((b) => errors.push({ row: b.idx + 2, msg: error.message }));
      else inserted += slice.length;
    }

    await (supabase.from("import_jobs") as any).update({
      status: errors.length ? "completed_with_errors" : "completed",
      processed_rows: inserted, error_rows: errors.length,
      error_report: errors.slice(0, 500),
      mapping: { name: jobName, mapping, headers, file_name: file?.name, import_status: importStatus, duplicates },
    }).eq("id", job!.id);

    await logAudit({ action: "csv_import", module: cfg.key, record_table: "import_jobs", record_id: job!.id, diff: { inserted, skipped, duplicates, errors: errors.length } });

    setResult({ inserted, skipped, duplicates, errors });
    setImporting(false);
    setStep(6);
    onDone?.();
  };

  const validRowCount = rows.length - new Set(validationErrors.map((e) => e.row)).size;

  const dbDupCount = dbDuplicates.size + dbDupNames.size;

  return (
    <Card className="p-6 space-y-6">
      <div className="flex items-center gap-2 text-sm overflow-x-auto">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className={`flex items-center gap-2 shrink-0 ${step >= n ? "text-foreground" : "text-muted-foreground"}`}>
            <div className={`w-6 h-6 rounded-full grid place-items-center text-xs font-semibold ${step >= n ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{n}</div>
            <span className="hidden sm:inline">{STEP_LABELS[n - 1]}</span>
            {n < 6 && <span className="w-4 h-px bg-border" />}
          </div>
        ))}
      </div>

      {/* Step 1: Module */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <Label className="text-xs">What are you importing?</Label>
            <Select value={moduleKey} onValueChange={(v) => { setModuleKey(v); setFile(null); setPastedCsv(""); setRows([]); setHeaders([]); setMapping({}); setImportStatus((IMPORT_MODULES.find((m) => m.key === v)?.statusOptions || DEFAULT_STATUSES)[0].value); }}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-80">
                {Object.entries(IMPORT_MODULES.reduce((acc, m) => {
                  const g = m.group || "Other";
                  (acc[g] = acc[g] || []).push(m);
                  return acc;
                }, {} as Record<string, ModuleConfig[]>)).map(([g, mods]) => (
                  <div key={g}>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g}</div>
                    {mods.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
                  </div>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-2">
              Will import into <code className="px-1 bg-muted rounded">{cfg.table}</code>. Required fields: {cfg.fields.filter((f) => f.required).map((f) => f.label).join(", ") || "none"}.
            </p>
          </div>
          <div>
            <Label className="text-xs">Import name (for the audit log)</Label>
            <Input className="mt-1" value={importName} onChange={(e) => setImportName(e.target.value)} placeholder={`e.g. ${cfg.label} – ${new Date().toLocaleDateString()}`} />
          </div>
        </div>
      )}

      {/* Step 2: Upload */}
      {step === 2 && (
        <div className="space-y-4">
          {inputMode === "paste" ? (
            <div>
              <Label className="text-xs">Paste CSV content (first row is the header)</Label>
              <textarea
                className="mt-1 w-full h-48 rounded-md border border-input bg-background p-3 text-xs font-mono"
                placeholder={`name,slug,city\nKamala Cafe,kamala-cafe,Edison`}
                value={pastedCsv}
                onChange={(e) => onPaste(e.target.value)}
              />
            </div>
          ) : (
            <div>
              <Label className="text-xs">CSV file</Label>
              <Input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0] || null)} className="mt-1" />
            </div>
          )}
          {rows.length > 0 && (
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4" />
              {file?.name || "Pasted CSV"} · {rows.length} rows · {headers.length} columns auto-detected
            </div>
          )}
        </div>
      )}

      {/* Step 3: Field mapping */}
      {step === 3 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            We auto-detected {Object.keys(mapping).filter((k) => mapping[k]).length} of {cfg.fields.length} fields. Adjust as needed — required fields are marked with *.
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            {cfg.fields.map((f) => (
              <div key={f.key}>
                <Label className="text-xs">
                  {f.label}{f.required && " *"}
                  {f.type && <span className="ml-1 text-[10px] uppercase text-muted-foreground">({f.type})</span>}
                </Label>
                <Select value={mapping[f.key] || "__none__"} onValueChange={(v) => setMapping({ ...mapping, [f.key]: v === "__none__" ? "" : v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="— skip —" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— skip —</SelectItem>
                    {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
          {missingRequired.length > 0 && (
            <div className="text-xs text-rose-600">Missing required mapping: {missingRequired.join(", ")}</div>
          )}
        </div>
      )}

      {/* Step 4: Validate + duplicate detection */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="bg-muted/40 rounded-lg p-3">
              <div className="text-xs text-muted-foreground">Total rows</div>
              <div className="text-xl font-semibold">{rows.length}</div>
            </div>
            <div className="bg-emerald-500/10 rounded-lg p-3">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">Valid</div>
              <div className="text-xl font-semibold text-emerald-700 dark:text-emerald-300">{validRowCount}</div>
            </div>
            <div className={`rounded-lg p-3 ${validationErrors.length ? "bg-rose-500/10" : "bg-muted/40"}`}>
              <div className={`text-xs ${validationErrors.length ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>Issues</div>
              <div className={`text-xl font-semibold ${validationErrors.length ? "text-rose-700 dark:text-rose-300" : ""}`}>{validationErrors.length}</div>
            </div>
            <div className={`rounded-lg p-3 ${dbDupCount ? "bg-amber-500/10" : "bg-muted/40"}`}>
              <div className={`text-xs ${dbDupCount ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>DB duplicates</div>
              <div className={`text-xl font-semibold ${dbDupCount ? "text-amber-700 dark:text-amber-300" : ""}`}>{dbDupCount}</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-muted-foreground">
              Validators run: required fields, email, phone, URL, image URL, date, number, slug
              {cfg.rowValidators?.length ? ", incomplete address, expired deal, event date sanity" : ""}
              {cfg.extraDedupeFields?.length ? `, duplicate ${cfg.extraDedupeFields.join("/")}` : ""}.
            </div>
            <Button size="sm" variant="outline" onClick={checkDbDuplicates}>
              <RefreshCw className="h-3 w-3" /> Check existing DB records
            </Button>
          </div>

          {validationErrors.length > 0 && (
            <div className="border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-medium">
                  <AlertTriangle className="h-4 w-4" /> Validation issues — these rows will be skipped
                </div>
                <Button size="sm" variant="outline" onClick={() => downloadErrorCsv(validationErrors)}>
                  <Download className="h-3 w-3" /> Download errors
                </Button>
              </div>
              <div className="max-h-40 overflow-auto text-xs space-y-0.5">
                {validationErrors.slice(0, 30).map((e, i) => (
                  <div key={i}><span className="text-muted-foreground">Row {e.row}{e.field ? ` · ${e.field}` : ""}:</span> {e.msg}</div>
                ))}
                {validationErrors.length > 30 && <div className="text-muted-foreground italic">+ {validationErrors.length - 30} more (download to see all)</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 5: Preview + import status */}
      {step === 5 && (
        <div className="space-y-4">
          <div className="overflow-x-auto bg-muted/30 border border-border rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-muted/60">
                <tr>{cfg.fields.map((f) => <th key={f.key} className="text-left px-3 py-2 font-semibold">{f.label}</th>)}</tr>
              </thead>
              <tbody>
                {previewRows.map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    {cfg.fields.map((f) => <td key={f.key} className="px-3 py-2 truncate max-w-[160px]">{String((r as any)[f.key] ?? "—")}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            {!cfg.noStatus && (
              <div>
                <Label className="text-xs">Import as</Label>
                <Select value={importStatus} onValueChange={setImportStatus}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{statusOpts.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            {(cfg.dedupeKey || cfg.extraDedupeFields?.length) && (
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm h-9">
                  <Checkbox checked={dedupe} onCheckedChange={(v) => setDedupe(!!v)} />
                  Skip duplicates ({[cfg.dedupeKey, ...(cfg.extraDedupeFields || [])].filter(Boolean).join(" / ")})
                </label>
              </div>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            About to import <span className="font-semibold text-foreground">{validRowCount}</span> valid rows into <code className="px-1 bg-muted rounded">{cfg.table}</code>.
          </div>
        </div>
      )}

      {/* Step 6: Done */}
      {step === 6 && result && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
            <div className="text-lg font-semibold">Import complete</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="bg-muted/40 rounded-lg p-3"><div className="text-xs text-muted-foreground">Inserted</div><div className="text-xl font-semibold text-emerald-700 dark:text-emerald-300">{result.inserted}</div></div>
            <div className="bg-muted/40 rounded-lg p-3"><div className="text-xs text-muted-foreground">Duplicates skipped</div><div className="text-xl font-semibold">{result.duplicates}</div></div>
            <div className="bg-muted/40 rounded-lg p-3"><div className="text-xs text-muted-foreground">Total skipped</div><div className="text-xl font-semibold">{result.skipped}</div></div>
            <div className="bg-muted/40 rounded-lg p-3"><div className="text-xs text-muted-foreground">Errors</div><div className="text-xl font-semibold text-rose-600">{result.errors.length}</div></div>
          </div>
          {result.errors.length > 0 && (
            <div className="space-y-2">
              <Button size="sm" variant="outline" onClick={() => downloadErrorCsv(result.errors)}>
                <Download className="h-4 w-4" /> Download error report
              </Button>
              <div className="max-h-48 overflow-auto text-xs bg-muted/30 rounded-lg p-3 space-y-1">
                {result.errors.slice(0, 50).map((e, i) => <div key={i}><span className="text-muted-foreground">Row {e.row}{e.field ? ` · ${e.field}` : ""}:</span> {e.msg}</div>)}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-between pt-2 border-t border-border">
        <Button variant="ghost" onClick={back} disabled={step === 1 || importing}><ArrowLeft className="h-4 w-4" /> Back</Button>
        {step < 5 && (
          <Button variant="hero" onClick={() => { if (step === 3) setTimeout(checkDbDuplicates, 0); next(); }} disabled={(step === 2 && !canNextFrom2) || (step === 3 && !canNextFrom3)}>
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        )}
        {step === 5 && (
          <Button variant="hero" onClick={runImport} disabled={importing || validRowCount === 0}>
            {importing ? <><Loader2 className="h-4 w-4 animate-spin" /> Importing…</> : <><UploadCloud className="h-4 w-4" /> Import {validRowCount} rows</>}
          </Button>
        )}
        {step === 6 && (
          <Button variant="hero" onClick={() => { setStep(1); setFile(null); setPastedCsv(""); setRows([]); setHeaders([]); setMapping({}); setResult(null); }}>
            Start new import
          </Button>
        )}
      </div>
    </Card>
  );
}
