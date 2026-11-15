import { toast } from "sonner";
import { Outlet, Link, useLocation } from "react-router-dom";
import { useState, useMemo } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Search, LogOut, ExternalLink, ChevronRight } from "lucide-react";
import AdminSidebar from "./AdminSidebar";
import AdminRoute from "./AdminRoute";
import AdminCommandPalette from "./AdminCommandPalette";
import QuickCreateMenu from "./QuickCreateMenu";
import NotificationsMenu from "./NotificationsMenu";
import { ConfirmProvider } from "./ConfirmDialog";
import { useAuth } from "@/hooks/useAuth";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const CRUMB_LABELS: Record<string, string> = {
  admin: "Admin",
  "my-work": "My Work",
  activity: "Activity Feed",
  notifications: "Notifications",
  news: "News",
  authors: "Authors",
  media: "Media Library",
  directory: "Directory",
  claims: "Claim Verification",
  events: "Events",
  deals: "Deals",
  jobs: "Jobs",
  marketplace: "Marketplace",
  reels: "Reels & Videos",
  moderation: "Moderation Queue",
  uploads: "Data Uploads",
  quality: "Quality Warnings",
  crm: "CRM",
  sponsors: "Sponsors",
  packages: "Packages",
  revenue: "Revenue",
  reports: "Reports",
  users: "Users & Roles",
  taxonomy: "Taxonomy",
  locations: "Locations",
  settings: "Settings",
  audit: "Audit Log",
};

const labelFor = (slug: string) =>
  CRUMB_LABELS[slug] ??
  slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function Topbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const { user, signOut } = useAuth();
  const { roles } = useAdminPermissions();
  const initial = (user?.email || "?").charAt(0).toUpperCase();
  return (
    <header className="h-14 border-b border-border bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/70 flex items-center gap-2 px-3 sticky top-0 z-30">
      <SidebarTrigger />
      <Link to="/admin" className="font-semibold tracking-tight text-sm hidden sm:flex items-center gap-1.5 pr-2 border-r border-border h-9">
        <span>DesiHerald</span>
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium px-1.5 py-0.5 rounded bg-muted">Admin</span>
      </Link>
      <button
        type="button"
        onClick={onOpenPalette}
        className="ml-2 flex-1 max-w-md hidden md:flex items-center gap-2 h-9 px-3 rounded-md border border-border bg-background text-sm text-muted-foreground hover:bg-muted/40 hover:border-foreground/20 transition"
      >
        <Search className="h-4 w-4" />
        <span>Search modules, records…</span>
        <kbd className="ml-auto text-[10px] bg-muted px-1.5 py-0.5 rounded border border-border">⌘K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <QuickCreateMenu />
        <NotificationsMenu />
        <Button asChild size="sm" variant="ghost" className="hidden lg:inline-flex gap-1.5 text-muted-foreground hover:text-foreground">
          <Link to="/" target="_blank"><ExternalLink className="h-4 w-4" /> View site</Link>
        </Button>
        <div className="w-px h-6 bg-border mx-1 hidden sm:block" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-8 w-8 rounded-full bg-primary/10 text-primary text-sm font-semibold grid place-items-center hover:bg-primary/20 transition ring-1 ring-border">
              {initial}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="space-y-0.5">
              <div className="text-xs font-normal text-muted-foreground truncate">{user?.email}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{roles.join(", ") || "staff"}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to="/">View public site</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/admin/audit">Audit log</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/admin/settings">Settings</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => { signOut().catch(() => toast.error("Signed out in this tab. Sign-out could not be confirmed with the server; sign out again when online.")); }} className="text-rose-600">
              <LogOut className="h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const crumbs = useMemo(() => {
    const parts = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
    return parts.map((slug, i) => ({
      slug,
      label: labelFor(slug),
      href: "/admin/" + parts.slice(0, i + 1).join("/"),
    }));
  }, [pathname]);

  if (crumbs.length === 0) return null;
  return (
    <nav
      aria-label="Breadcrumb"
      className="px-6 h-9 flex items-center text-xs text-muted-foreground bg-card border-b border-border"
    >
      <Link to="/admin" className="hover:text-foreground transition">Admin</Link>
      {crumbs.map((c, i) => (
        <span key={c.href} className="flex items-center">
          <ChevronRight className="h-3 w-3 mx-1.5 opacity-60" />
          {i === crumbs.length - 1 ? (
            <span className="text-foreground font-medium">{c.label}</span>
          ) : (
            <Link to={c.href} className="hover:text-foreground transition">{c.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  return (
    <AdminRoute>
      <SidebarProvider>
        <ConfirmProvider>
          <div className="min-h-screen flex w-full bg-muted/30">
            <AdminSidebar />
            <div className="flex-1 flex flex-col min-w-0">
              <Topbar onOpenPalette={() => setPaletteOpen(true)} />
              <Breadcrumbs pathname={pathname} />
              <main className="flex-1 p-6 overflow-x-hidden">
                <Outlet />
              </main>
              <AdminCommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
            </div>
          </div>
        </ConfirmProvider>
      </SidebarProvider>
    </AdminRoute>
  );
}
