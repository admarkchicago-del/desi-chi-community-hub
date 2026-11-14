import { ReactNode } from "react";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";
import type { Action, Resource } from "@/lib/admin/permissions";

/**
 * Conditionally render children only if the current user has the given
 * capability. Renders `fallback` (or nothing) otherwise.
 *
 * Example:
 *   <Can resource="news" action="publish">
 *     <Button>Publish</Button>
 *   </Can>
 */
export default function Can({
  resource,
  action,
  children,
  fallback = null,
}: {
  resource: Resource;
  action: Action;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { can, loading } = useAdminPermissions();
  if (loading) return null;
  return <>{can(resource, action) ? children : fallback}</>;
}

/** Inline boolean form, useful for `disabled` or conditional logic. */
export function useCan(resource: Resource, action: Action): boolean {
  const { can } = useAdminPermissions();
  return can(resource, action);
}
