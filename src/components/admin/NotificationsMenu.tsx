import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bell, ShieldCheck, FileWarning, Clock } from "lucide-react";

type Item = { icon: any; label: string; to: string; count: number; tone?: string };

async function safeCount(table: string, build: (q: any) => any) {
  try {
    const { count } = await build(supabase.from(table as any).select("id", { count: "exact", head: true }));
    return count ?? 0;
  } catch { return 0; }
}

export default function NotificationsMenu() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [pendingBiz, pendingEvents, pendingJobs, pendingDeals, pendingClass, pendingReels, failedImports, expiringClass] = await Promise.all([
        safeCount("businesses", (q) => q.eq("status", "pending")),
        // Events track review state on moderation_status; `status` is the publish state enum.
        safeCount("events", (q) => q.eq("moderation_status", "pending")),
        safeCount("jobs", (q) => q.eq("status", "pending")),
        safeCount("deals", (q) => q.eq("status", "pending")),
        safeCount("classifieds_listings", (q) => q.eq("status", "pending")),
        safeCount("reels", (q) => q.eq("status", "pending")),
        safeCount("import_jobs", (q) => q.in("status", ["failed", "completed_with_errors"])),
        safeCount("classifieds_listings", (q) =>
          q.eq("status", "active").not("expires_at", "is", null).lte("expires_at", new Date(Date.now() + 7 * 86400000).toISOString())
        ),
      ]);
      const pending = pendingBiz + pendingEvents + pendingJobs + pendingDeals + pendingClass + pendingReels;
      setItems([
        { icon: ShieldCheck, label: "Pending approvals", count: pending, to: "/admin/moderation", tone: pending > 0 ? "warn" : undefined },
        { icon: FileWarning, label: "Failed / partial imports", count: failedImports, to: "/admin/uploads", tone: failedImports > 0 ? "warn" : undefined },
        { icon: Clock, label: "Expiring listings (7d)", count: expiringClass, to: "/admin/marketplace", tone: expiringClass > 0 ? "warn" : undefined },
      ]);
      setLoading(false);
    })();
  }, []);

  const total = items.reduce((a, b) => a + b.count, 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="relative h-9 w-9">
          <Bell className="h-4 w-4" />
          {total > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-semibold grid place-items-center">
              {total > 99 ? "99+" : total}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="flex items-center justify-between text-xs">
          <span>Notifications</span>
          {loading && <span className="text-muted-foreground">loading…</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="py-1">
          {items.map((i) => (
            <Link key={i.to + i.label} to={i.to} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50 rounded-sm">
              <i.icon className={`h-4 w-4 ${i.tone === "warn" ? "text-amber-600" : "text-muted-foreground"}`} />
              <span className="flex-1">{i.label}</span>
              <span className={`text-xs font-semibold ${i.tone === "warn" ? "text-amber-600" : "text-muted-foreground"}`}>{i.count}</span>
            </Link>
          ))}
          {total === 0 && !loading && (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">You're all caught up 🎉</div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
