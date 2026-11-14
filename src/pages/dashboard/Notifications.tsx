import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BellOff } from "lucide-react";

export default function Notifications() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        <p className="text-sm text-muted-foreground">Account-wide notifications aren't available yet.</p>
      </div>
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <BellOff className="h-5 w-5 text-muted-foreground mt-0.5" />
            <p className="text-sm">
              We don't have a central inbox yet, so nothing is shown here. Updates that already exist live inside each section:
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline"><Link to="/dashboard/marketplace/inquiries">Marketplace inquiries</Link></Button>
            <Button asChild size="sm" variant="outline"><Link to="/dashboard/jobs">Jobs</Link></Button>
            <Button asChild size="sm" variant="outline"><Link to="/dashboard/my-posts">My posts</Link></Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
