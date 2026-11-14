import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { canAny, type Action, type Resource, type Role, STAFF_ROLES } from "@/lib/admin/permissions";

// Backwards-compatible re-export so existing imports keep working.
export type AdminRole = Role;

export function useAdminPermissions() {
  const { user, loading: authLoading } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRoles = useCallback(async (userId: string | undefined) => {
    if (!userId) { setRoles([]); setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    setRoles(((data as any) || []).map((r: any) => r.role as Role));
    setLoading(false);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => { if (alive) await fetchRoles(user?.id); })();
    return () => { alive = false; };
  }, [user?.id, fetchRoles]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        fetchRoles(session?.user?.id);
      } else if (event === "SIGNED_OUT") {
        setRoles([]);
        setLoading(false);
      }
    });
    return () => { sub.subscription.unsubscribe(); };
  }, [fetchRoles]);

  return useMemo(() => {
    const hasRole = (r: Role) => roles.includes(r);
    const isAdmin = hasRole("admin") || hasRole("super_admin") || hasRole("owner");
    const isStaff = roles.some((r) => STAFF_ROLES.includes(r)) || isAdmin;
    const can = (resource: Resource, action: Action) => canAny(roles, resource, action);

    // Legacy capability flags — preserved so existing call-sites keep working.
    const legacy = {
      manageContent: can("news", "edit") || can("directory", "edit") || can("events", "edit"),
      moderate: can("moderation", "approve"),
      manageRevenue: can("revenue", "view") || can("crm", "view") || can("sponsors", "view") || can("packages", "view"),
      manageUsers: can("users", "manage_users") || isAdmin,
      manageTaxonomy: can("taxonomy", "edit"),
    };

    // Both call styles supported:
    //   perms.can("news", "publish")  ✅ new
    //   perms.can.manageContent       ✅ legacy
    const canHybrid = Object.assign(can, legacy) as typeof can & typeof legacy;

    return {
      roles,
      isAdmin,
      isStaff,
      can: canHybrid,
      hasRole,
      loading: authLoading || loading,
      refetch: () => fetchRoles(user?.id),
    };
  }, [roles, authLoading, loading, user?.id, fetchRoles]);
}
