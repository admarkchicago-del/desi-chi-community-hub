import { Card } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function AdminPlaceholder({ title, description }: { title: string; description?: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <Card className="p-12 text-center">
        <Construction className="h-10 w-10 mx-auto text-muted-foreground" />
        <div className="mt-4 text-sm font-medium">Coming soon</div>
        <p className="mt-1 text-xs text-muted-foreground max-w-md mx-auto">
          This module is part of the next admin upgrade wave. The data model and core
          screens are scheduled; the surface area is reserved here so navigation stays stable.
        </p>
      </Card>
    </div>
  );
}
