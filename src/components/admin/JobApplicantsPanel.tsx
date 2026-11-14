import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/components/ui/use-toast";
import { Mail, Phone, FileText, ExternalLink, Briefcase, MapPin, Calendar, User } from "lucide-react";

type App = Record<string, any>;

const STATUSES = ["applied", "viewed", "shortlisted", "interview", "rejected", "hired", "withdrawn"] as const;
type Status = typeof STATUSES[number];

const STATUS_COLOR: Record<Status, string> = {
  applied: "bg-slate-500 hover:bg-slate-500",
  viewed: "bg-blue-500 hover:bg-blue-500",
  shortlisted: "bg-violet-500 hover:bg-violet-500",
  interview: "bg-amber-500 hover:bg-amber-500",
  rejected: "bg-rose-500 hover:bg-rose-500",
  hired: "bg-emerald-600 hover:bg-emerald-600",
  withdrawn: "bg-zinc-400 hover:bg-zinc-400",
};

export default function JobApplicantsPanel() {
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<App[]>([]);
  const [jobs, setJobs] = useState<Map<string, any>>(new Map());
  const [candidates, setCandidates] = useState<Map<string, any>>(new Map());
  const [resumes, setResumes] = useState<Map<string, any>>(new Map());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [jobFilter, setJobFilter] = useState<string>("all");

  const load = async () => {
    setLoading(true);
    const { data: a } = await supabase
      .from("job_applications")
      .select("*")
      .order("applied_at", { ascending: false })
      .limit(500);
    const rows = a || [];
    setApps(rows);

    const jobIds = Array.from(new Set(rows.map((r: any) => r.job_id).filter(Boolean)));
    const userIds = Array.from(new Set(rows.map((r: any) => r.candidate_user_id).filter(Boolean)));
    const resumeIds = Array.from(new Set(rows.map((r: any) => r.resume_id).filter(Boolean)));

    const [jobsRes, candRes, resRes] = await Promise.all([
      jobIds.length ? supabase.from("jobs").select("id, title, slug, city, state, location, type, employer_id").in("id", jobIds) : Promise.resolve({ data: [] } as any),
      userIds.length ? supabase.from("candidate_profiles").select("*").in("user_id", userIds) : Promise.resolve({ data: [] } as any),
      resumeIds.length ? supabase.from("resumes").select("*").in("id", resumeIds) : Promise.resolve({ data: [] } as any),
    ]);
    setJobs(new Map((jobsRes.data || []).map((r: any) => [r.id, r])));
    setCandidates(new Map((candRes.data || []).map((r: any) => [r.user_id, r])));
    setResumes(new Map((resRes.data || []).map((r: any) => [r.id, r])));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (jobFilter !== "all" && a.job_id !== jobFilter) return false;
      if (q) {
        const job = jobs.get(a.job_id);
        const hay = [a.applicant_name, a.applicant_email, a.applicant_phone, job?.title].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apps, search, statusFilter, jobFilter, jobs]);

  const selected = filtered.find((a) => a.id === selectedId) || filtered[0] || null;

  const updateStatus = async (id: string, status: Status) => {
    const { error } = await supabase.from("job_applications").update({ status }).eq("id", id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    toast({ title: "Status updated", description: `Marked as ${status}` });
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: apps.length };
    for (const s of STATUSES) c[s] = 0;
    for (const a of apps) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [apps]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Input
          placeholder="Search by name, email, phone, job title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses ({counts.all})</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">{s} ({counts[s] || 0})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={jobFilter} onValueChange={setJobFilter}>
          <SelectTrigger className="w-64"><SelectValue placeholder="Filter by job" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All jobs</SelectItem>
            {Array.from(jobs.values()).map((j: any) => (
              <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={load}>Refresh</Button>
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} of {apps.length}</span>
      </div>

      <div className="grid md:grid-cols-[380px,1fr] gap-4">
        <Card className="p-0 overflow-hidden">
          <ScrollArea className="h-[640px]">
            {loading ? (
              <div className="p-6 text-sm text-muted-foreground">Loading…</div>
            ) : filtered.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground">No applicants match these filters.</div>
            ) : (
              <ul className="divide-y">
                {filtered.map((a) => {
                  const job = jobs.get(a.job_id);
                  const active = selected?.id === a.id;
                  return (
                    <li key={a.id}>
                      <button
                        onClick={() => setSelectedId(a.id)}
                        className={`w-full text-left p-3 hover:bg-muted/50 transition ${active ? "bg-muted" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{a.applicant_name || "Unnamed applicant"}</div>
                            <div className="text-xs text-muted-foreground truncate">{job?.title || "—"}</div>
                          </div>
                          <Badge className={`${STATUS_COLOR[a.status as Status] || ""} text-white capitalize text-[10px]`}>{a.status}</Badge>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-1">{new Date(a.applied_at).toLocaleString()}</div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </ScrollArea>
        </Card>

        <Card className="p-5">
          {!selected ? (
            <div className="text-sm text-muted-foreground">Select an applicant to view details.</div>
          ) : (
            <ApplicantDetail
              app={selected}
              job={jobs.get(selected.job_id)}
              candidate={candidates.get(selected.candidate_user_id)}
              resume={selected.resume_id ? resumes.get(selected.resume_id) : null}
              onStatusChange={(s) => updateStatus(selected.id, s)}
            />
          )}
        </Card>
      </div>
    </div>
  );
}

function ApplicantDetail({ app, job, candidate, resume, onStatusChange }: { app: App; job: any; candidate: any; resume: any; onStatusChange: (s: Status) => void; }) {
  const [notes, setNotes] = useState(app.cover_letter || "");
  useEffect(() => setNotes(app.cover_letter || ""), [app.id]);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2"><User className="h-4 w-4" />{app.applicant_name || "Unnamed"}</h3>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1"><Calendar className="h-3 w-3" />Applied {new Date(app.applied_at).toLocaleString()}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Status:</span>
          <Select value={app.status} onValueChange={(v) => onStatusChange(v as Status)}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        {app.applicant_email && (
          <a href={`mailto:${app.applicant_email}`} className="inline-flex items-center gap-2 text-primary hover:underline"><Mail className="h-4 w-4" />{app.applicant_email}</a>
        )}
        {app.applicant_phone && (
          <a href={`tel:${app.applicant_phone}`} className="inline-flex items-center gap-2 text-primary hover:underline"><Phone className="h-4 w-4" />{app.applicant_phone}</a>
        )}
      </div>

      {job && (
        <div className="rounded-lg border p-3 bg-muted/30">
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5 flex items-center gap-1"><Briefcase className="h-3 w-3" />Job</div>
          <div className="font-medium">{job.title}</div>
          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
            {job.type && <Badge variant="outline" className="capitalize">{String(job.type).replace(/_/g, " ")}</Badge>}
            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location || [job.city, job.state].filter(Boolean).join(", ") || "—"}</span>
          </div>
          {job.slug && (
            <a href={`/jobs/${job.slug}`} target="_blank" rel="noreferrer" className="text-xs text-primary underline inline-flex items-center gap-1 mt-1.5">
              <ExternalLink className="h-3 w-3" />View job posting
            </a>
          )}
        </div>
      )}

      {candidate && (
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5">Candidate profile</div>
          <div className="text-sm space-y-1">
            {candidate.headline && <div className="font-medium">{candidate.headline}</div>}
            {(candidate.city || candidate.state) && <div className="text-xs text-muted-foreground"><MapPin className="h-3 w-3 inline mr-1" />{[candidate.city, candidate.state].filter(Boolean).join(", ")}</div>}
            {typeof candidate.experience_years === "number" && <div className="text-xs">{candidate.experience_years} years experience</div>}
            {candidate.work_authorization && <div className="text-xs">Work auth: {candidate.work_authorization}</div>}
            {candidate.summary && <p className="text-xs text-muted-foreground whitespace-pre-wrap line-clamp-4 mt-1">{candidate.summary}</p>}
            {candidate.skills?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {candidate.skills.slice(0, 12).map((s: string) => <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>)}
              </div>
            )}
          </div>
        </div>
      )}

      {resume && (
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5">Resume</div>
          <a href={resume.file_url || resume.url || "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline">
            <FileText className="h-4 w-4" />{resume.file_name || resume.name || "Download resume"}
          </a>
        </div>
      )}

      {app.cover_letter && (
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5">Cover letter</div>
          <p className="text-sm whitespace-pre-wrap bg-muted/30 p-3 rounded border">{app.cover_letter}</p>
        </div>
      )}

      {Array.isArray(app.screener_answers) && app.screener_answers.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1.5">Screener answers</div>
          <ul className="space-y-2 text-sm">
            {app.screener_answers.map((qa: any, i: number) => (
              <li key={i} className="border rounded p-2">
                <div className="text-xs text-muted-foreground">{qa.question || `Question ${i + 1}`}</div>
                <div>{String(qa.answer ?? "—")}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-2 border-t">
        {(["shortlisted", "interview", "hired", "rejected"] as Status[]).map((s) => (
          <Button
            key={s}
            size="sm"
            variant={app.status === s ? "default" : "outline"}
            className="capitalize"
            onClick={() => onStatusChange(s)}
          >
            Mark {s}
          </Button>
        ))}
      </div>
    </div>
  );
}
