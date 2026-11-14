import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

interface Props {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  tone?: "default" | "warn" | "success";
}

const TONE: Record<NonNullable<Props["tone"]>, string> = {
  default: "text-primary",
  warn:    "text-amber-600",
  success: "text-emerald-600",
};

export default function StatCard({ icon: Icon, label, value, hint, href, tone = "default" }: Props) {
  const body = (
    <Card className="hover:shadow-sm transition-shadow h-full">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <Icon className={`h-4 w-4 ${TONE[tone]}`} />
          {href && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        </div>
        <div className="text-2xl font-bold mt-2">{value}</div>
        <div className="text-xs font-medium">{label}</div>
        {hint && <div className="text-[11px] text-muted-foreground mt-0.5 truncate">{hint}</div>}
      </CardContent>
    </Card>
  );
  return href ? <Link to={href} className="block">{body}</Link> : body;
}
