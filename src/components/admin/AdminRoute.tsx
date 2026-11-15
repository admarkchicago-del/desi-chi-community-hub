import { toast } from "sonner";
import { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Action, Resource } from "@/lib/admin/permissions";

type Requires = { resource: Resource; action?: Action };

export default function AdminRoute({
  children,
  requires,
}: {
  children: ReactNode;
  /** Optional capability check. Falls back to the staff-level gate. */
  requires?: Requires;
}) {
  const { user, loading: authLoading, signOut } = useAuth();
  const { isStaff, can, loading } = useAdminPermissions();

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth?redirect=/admin" replace />;

  const allowed = requires
    ? can(requires.resource, requires.action ?? "view")
    : isStaff;

  if (!allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
        <div className="w-full max-w-md bg-card border border-border/60 rounded-2xl shadow-card p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-secondary">Access denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account <span className="font-medium text-foreground">{user.email}</span> does not have
            permission to {requires
              ? <>perform <span className="font-medium">{requires.action ?? "view"}</span> on <span className="font-medium">{requires.resource}</span></>
              : "access the admin panel"}.
            {" "}If you believe this is a mistake, please contact a site administrator.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button asChild variant="hero" className="w-full">
              <Link to="/">Back to home</Link>
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                try { await signOut(); window.location.href = "/auth?redirect=/admin"; }
                catch { toast.error("Signed out in this tab, but sign-out could not be confirmed with the server."); }
              }}
            >
              Sign in with a different account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
