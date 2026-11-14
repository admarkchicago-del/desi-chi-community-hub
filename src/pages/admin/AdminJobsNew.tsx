import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import ModuleManager from "@/components/admin/ModuleManager";
import JobApplicantsPanel from "@/components/admin/JobApplicantsPanel";
import JobsModerationPanel from "@/components/admin/JobsModerationPanel";
import JobsActivationPanel from "@/components/admin/JobsActivationPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Briefcase, Building2, MapPin, DollarSign, Users, Mail, ExternalLink, Star } from "lucide-react";

type Job = Record<string, any>;

const fmtMoney = (cents?: number | null, currency = "USD") => {
  if (cents == null) return null;
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);
};

const fmtSalary = (r: Job) => {
  const lo = fmtMoney(r.salary_min_cents, r.currency || "USD");
  const hi = fmtMoney(r.salary_max_cents, r.currency || "USD");
  if (!lo && !hi) return null;
  const range = lo && hi && lo !== hi ? `${lo} – ${hi}` : (lo || hi);
  return `${range}${r.salary_period ? ` / ${r.salary_period}` : ""}`;
};

const isExpired = (r: Job) => r.expires_at && new Date(r.expires_at) < new Date();

export default function AdminJobsNew() {
  const [employers, setEmployers] = useState<Map<string, any>>(new Map());

  useEffect(() => {
    supabase
      .from("employers")
      .select("id, name, logo, verified, plan, active_package, website, email")
      .then(({ data }) => setEmployers(new Map((data || []).map((r: any) => [r.id, r]))));
  }, []);

  return (
    <Tabs defaultValue="jobs" className="space-y-4">
      <TabsList>
        <TabsTrigger value="jobs">Jobs</TabsTrigger>
        <TabsTrigger value="moderation">Moderation</TabsTrigger>
        <TabsTrigger value="applicants">Applicants</TabsTrigger>
        <TabsTrigger value="activation">Activation</TabsTrigger>
      </TabsList>
      <TabsContent value="activation" className="mt-0">
        <JobsActivationPanel />
      </TabsContent>
      <TabsContent value="moderation" className="mt-0">
        <JobsModerationPanel />
      </TabsContent>
      <TabsContent value="jobs" className="mt-0">
    <ModuleManager
      config={{
        table: "jobs",
        module: "jobs",
        title: "Jobs",
        description: "Manage job postings, employers, packages, and applicants.",
        selectFields:
          "id, title, slug, status, type, work_mode, experience_level, schedule, salary_min_cents, salary_max_cents, salary_period, currency, employer_id, business_id, city, state, location, application_method, application_target, is_featured, is_sponsored, sponsor_label, urgent, view_count, application_count, posted_at, expires_at, created_at, updated_at, description, responsibilities, qualifications, benefits, category_slug",
        searchKeys: ["title", "city", "location"],
        orderBy: { column: "created_at" },
        statuses: ["draft", "pending", "approved", "rejected", "expired", "archived"],
        featureColumn: "is_featured",
        publicPath: (r) => (r.slug ? `/jobs/${r.slug}` : null),
        extraColumns: [
          {
            key: "_employer",
            label: "Employer",
            render: (r) => {
              const e = employers.get(r.employer_id);
              if (!e) return <span className="text-muted-foreground text-xs italic">No profile</span>;
              return (
                <span className="inline-flex items-center gap-1.5">
                  {e.logo ? <img src={e.logo} alt="" className="h-5 w-5 rounded object-cover" /> : <Building2 className="h-3.5 w-3.5 text-muted-foreground" />}
                  <span className="truncate max-w-[140px]">{e.name}</span>
                  {e.verified && <Badge variant="secondary" className="text-[10px] px-1 py-0">✓</Badge>}
                </span>
              );
            },
          },
          {
            key: "_location",
            label: "Location",
            render: (r) => (
              <span className="inline-flex items-center gap-1 text-xs">
                {r.work_mode === "remote"
                  ? <Badge variant="secondary">Remote</Badge>
                  : r.work_mode === "hybrid"
                    ? <Badge variant="secondary">Hybrid</Badge>
                    : <><MapPin className="h-3 w-3" />{r.city || r.location || "—"}</>}
              </span>
            ),
          },
          { key: "type", label: "Type", render: (r) => r.type ? <Badge variant="outline" className="capitalize">{String(r.type).replace(/_/g, " ")}</Badge> : "—" },
          { key: "_salary", label: "Salary", render: (r) => fmtSalary(r) || <span className="text-muted-foreground text-xs">—</span> },
          {
            key: "_package",
            label: "Package",
            render: (r) => {
              const e = employers.get(r.employer_id);
              const plan = e?.active_package || e?.plan;
              if (r.is_sponsored) return <Badge className="bg-purple-500 hover:bg-purple-500">{r.sponsor_label || "Sponsored"}</Badge>;
              if (plan && plan !== "free") return <Badge className="capitalize">{plan}</Badge>;
              return <span className="text-muted-foreground text-xs">Free</span>;
            },
          },
          {
            key: "expires_at",
            label: "Expires",
            render: (r) => {
              if (!r.expires_at) return <span className="text-muted-foreground text-xs">—</span>;
              const d = new Date(r.expires_at);
              const expired = d < new Date();
              return <span className={`text-xs ${expired ? "text-rose-600 font-semibold" : "text-muted-foreground"}`}>{d.toLocaleDateString()}</span>;
            },
          },
          {
            key: "application_count",
            label: "Applicants",
            render: (r) => (
              <span className="inline-flex items-center gap-1 text-xs">
                <Users className="h-3 w-3" />{r.application_count ?? 0}
              </span>
            ),
          },
        ],
        detailFields: [
          { label: "Slug", render: (r) => <code className="text-xs">{r.slug}</code> },
          { label: "Employer", render: (r) => {
            const e = employers.get(r.employer_id);
            if (!e) return <span className="text-rose-600 text-xs">Missing employer profile</span>;
            return (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {e.logo && <img src={e.logo} alt="" className="h-8 w-8 rounded object-cover" />}
                  <div>
                    <div className="font-medium">{e.name}{e.verified && <Badge variant="secondary" className="ml-1.5 text-[10px]">Verified</Badge>}</div>
                    {e.website && <a href={e.website} target="_blank" rel="noreferrer" className="text-xs text-primary underline">{e.website}</a>}
                  </div>
                </div>
              </div>
            );
          }},
          { label: "Title", render: (r) => <span className="font-medium">{r.title}</span> },
          { label: "Location", render: (r) => (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm"><MapPin className="h-3.5 w-3.5" />{r.location || [r.city, r.state].filter(Boolean).join(", ") || "—"}</div>
              {r.work_mode && <Badge variant="secondary" className="capitalize">{r.work_mode}</Badge>}
            </div>
          )},
          { label: "Job type", render: (r) => (
            <div className="flex flex-wrap gap-1.5">
              {r.type && <Badge className="capitalize">{String(r.type).replace(/_/g, " ")}</Badge>}
              {r.experience_level && <Badge variant="outline" className="capitalize">{r.experience_level}</Badge>}
              {r.schedule && <Badge variant="outline">{r.schedule}</Badge>}
              {r.urgent && <Badge className="bg-rose-500 hover:bg-rose-500">Urgent</Badge>}
            </div>
          )},
          { label: "Salary", render: (r) => fmtSalary(r) || <span className="text-muted-foreground">Not specified</span> },
          { label: "Apply via", render: (r) => {
            if (!r.application_target) return <span className="text-rose-600 text-xs">No apply method</span>;
            if (r.application_method === "email" || r.application_target?.includes("@")) {
              return <a href={`mailto:${r.application_target}`} className="text-primary underline inline-flex items-center gap-1"><Mail className="h-3 w-3" />{r.application_target}</a>;
            }
            return <a href={r.application_target} target="_blank" rel="noreferrer" className="text-primary underline inline-flex items-center gap-1 break-all"><ExternalLink className="h-3 w-3" />{r.application_target}</a>;
          }},
          { label: "Description", render: (r) => r.description
            ? <p className="text-sm whitespace-pre-wrap line-clamp-6">{r.description}</p>
            : <span className="text-muted-foreground">—</span> },
          { label: "Package", render: (r) => {
            const e = employers.get(r.employer_id);
            const plan = e?.active_package || e?.plan;
            return (
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="capitalize">{plan || "free"}</Badge>
                {r.is_featured && <Badge className="bg-amber-500 hover:bg-amber-500"><Star className="h-3 w-3 mr-1" />Featured</Badge>}
                {r.is_sponsored && <Badge className="bg-purple-500 hover:bg-purple-500">{r.sponsor_label || "Sponsored"}</Badge>}
              </div>
            );
          }},
          { label: "Posted", render: (r) => r.posted_at ? new Date(r.posted_at).toLocaleString() : "—" },
          { label: "Expires", render: (r) => {
            if (!r.expires_at) return <span className="text-muted-foreground">No expiration</span>;
            const d = new Date(r.expires_at);
            const expired = d < new Date();
            return <span className={expired ? "text-rose-600 font-semibold" : ""}>{d.toLocaleString()}{expired ? " · expired" : ""}</span>;
          }},
          { label: "Views", render: (r) => r.view_count ?? 0 },
          { label: "Applicants", render: (r) => (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold">{r.application_count ?? 0}</span>
                <span className="text-xs text-muted-foreground">total</span>
              </div>
              <Link to={`/employer/applicants?job=${r.id}`} className="text-xs text-primary underline inline-flex items-center gap-1">
                <Users className="h-3 w-3" />Open applicant tracker →
              </Link>
              <div className="text-[10px] text-muted-foreground italic">ATS pipeline integration coming soon</div>
            </div>
          )},
          { label: "Created", render: (r) => r.created_at ? new Date(r.created_at).toLocaleString() : "—" },
        ],
        qualityChecks: (r) => {
          const i: { label: string; severity?: "warn" | "error" }[] = [];
          if (!r.salary_min_cents && !r.salary_max_cents) i.push({ label: "Missing salary" });
          if (!r.application_target) i.push({ label: "Missing apply method", severity: "error" });
          if (isExpired(r) && r.status !== "expired" && r.status !== "archived") i.push({ label: "Expired post", severity: "error" });
          if (!r.employer_id && !r.business_id) i.push({ label: "Missing employer profile", severity: "error" });
          if (!r.description || r.description.length < 60) i.push({ label: "Short or missing description" });
          if (!r.city && !r.location && r.work_mode !== "remote") i.push({ label: "Missing location" });
          if (!r.type) i.push({ label: "Missing job type" });
          return i;
        },
      }}
    />
      </TabsContent>
      <TabsContent value="applicants" className="mt-0">
        <JobApplicantsPanel />
      </TabsContent>
    </Tabs>
  );
}
