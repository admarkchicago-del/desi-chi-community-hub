import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/dashboard/EmptyState";
import { Construction, ArrowLeft } from "lucide-react";

interface Props {
  title: string;
  description?: string;
  phase?: 2 | 3;
}

export default function ModulePlaceholder({ title, description, phase = 2 }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1" /> Dashboard</Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight mt-1">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>

      <Card>
        <CardContent className="p-0">
          <EmptyState
            icon={Construction}
            title={`${title} — coming in Phase ${phase}`}
            description="This module is wired into the navigation and will be fully built next. The data model, status flows, and component patterns from Phase 1 will be reused here."
            ctaLabel="Back to dashboard"
            ctaHref="/dashboard"
          />
        </CardContent>
      </Card>
    </div>
  );
}
