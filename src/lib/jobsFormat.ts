import type { MockJob } from "@/data/jobsTaxonomy";

export const formatSalary = (j: Pick<MockJob, "salaryMin" | "salaryMax" | "salaryPeriod">) => {
  if (!j.salaryMin && !j.salaryMax) return "Competitive";
  const period = j.salaryPeriod === "hour" ? "/hr" : j.salaryPeriod === "month" ? "/mo" : "/yr";
  const fmt = (n: number) =>
    j.salaryPeriod === "hour" ? `$${n}` : `$${Math.round(n / 1000)}k`;
  if (j.salaryMin && j.salaryMax) return `${fmt(j.salaryMin)} – ${fmt(j.salaryMax)}${period}`;
  return `${fmt((j.salaryMin || j.salaryMax)!)}${period}`;
};

export const jobTypeLabel = (t: MockJob["type"]) =>
  ({ full_time: "Full-time", part_time: "Part-time", contract: "Contract", temp: "Temporary", internship: "Internship" }[t]);

export const workModeLabel = (m: MockJob["workMode"]) =>
  ({ onsite: "On-site", remote: "Remote", hybrid: "Hybrid" }[m]);

export const experienceLabel = (e: MockJob["experience"]) =>
  ({ entry: "Entry level", mid: "Mid level", senior: "Senior", manager: "Manager", executive: "Executive" }[e]);

export const timeSince = (iso: string) => {
  if (!iso || !Number.isFinite(Date.parse(iso))) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
};
