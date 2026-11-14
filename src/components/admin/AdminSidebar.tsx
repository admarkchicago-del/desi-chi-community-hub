import { NavLink, useLocation } from "react-router-dom";

import {
  LayoutDashboard, ShieldCheck, Newspaper, CalendarDays, Store, Tag,
  Briefcase, ShoppingBag, Film, UploadCloud, DollarSign, Users2,
  Map, UserCog, ScrollText, Activity, Bell, FolderOpen, Image as ImageIcon,
  Megaphone, Package, BarChart3, Settings as SettingsIcon, MapPin, Inbox,
  AlertTriangle, CreditCard, Flame, Rocket, ClipboardList, Mail,} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";

type Item = { title: string; url: string; icon: any; show?: (p: ReturnType<typeof useAdminPermissions>) => boolean; soon?: boolean };

const overview: Item[] = [
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
  { title: "My Work", url: "/admin/my-work", icon: Inbox },
  { title: "Activity Feed", url: "/admin/activity", icon: Activity },
  { title: "Notifications", url: "/admin/notifications", icon: Bell },
];

const content: Item[] = [
  { title: "News", url: "/admin/news", icon: Newspaper, show: (p) => p.can("news", "view") },
  { title: "News Submissions", url: "/admin/news-submissions", icon: Inbox, show: (p) => p.can("news", "view") },
  { title: "News Operations", url: "/admin/news-operations", icon: ClipboardList, show: (p) => p.can("news", "view") },

  { title: "News Analytics", url: "/admin/news-analytics", icon: BarChart3, show: (p) => p.can("news", "view") },
  { title: "News Audience", url: "/admin/news-audience", icon: Mail, show: (p) => p.can("news", "view") },

  { title: "Authors", url: "/admin/authors", icon: Users2, show: (p) => p.can("news", "edit") },
  { title: "Media Library", url: "/admin/media", icon: ImageIcon, show: (p) => p.can("media", "view") },
];

const community: Item[] = [
  { title: "Directory", url: "/admin/directory", icon: Store, show: (p) => p.can("directory", "view") },
  { title: "Directory Analytics", url: "/admin/directory-analytics", icon: BarChart3, show: (p) => p.can("directory", "view") },
  { title: "Directory Billing", url: "/admin/directory-billing", icon: CreditCard, show: (p) => p.can("directory", "view") },
  { title: "Commercial Ops", url: "/admin/commercial", icon: Flame, show: (p) => p.can("revenue", "view") || p.can("crm", "view") },
  { title: "Launch Control", url: "/admin/launch", icon: Rocket, show: (p) => p.can("revenue", "view") || p.can("settings", "manage_settings") },
  { title: "Claim Verification", url: "/admin/claims", icon: ShieldCheck, show: (p) => p.can("directory", "view") || p.can("moderation", "view") },
  { title: "Events", url: "/admin/events", icon: CalendarDays, show: (p) => p.can("events", "view") },
  { title: "Deals", url: "/admin/deals", icon: Tag, show: (p) => p.can("deals", "view") },
  { title: "Deals Activation", url: "/admin/deals/activation", icon: Rocket, show: (p) => p.can("deals", "view") },
  { title: "Jobs", url: "/admin/jobs", icon: Briefcase, show: (p) => p.can("jobs", "view") },
  { title: "Marketplace", url: "/admin/marketplace", icon: ShoppingBag, show: (p) => p.can("marketplace", "view") },
  { title: "DesiHeraldTV", url: "/admin/videos", icon: Film, show: (p) => p.can("reels", "view") || p.can("moderation", "view") },
  { title: "Reels", url: "/admin/reels", icon: Film, show: (p) => p.can("reels", "view") },
];

const ops: Item[] = [
  { title: "Moderation Queue", url: "/admin/moderation", icon: ShieldCheck, show: (p) => p.can("moderation", "view") },
  { title: "Data Uploads", url: "/admin/uploads", icon: UploadCloud, show: (p) => p.can("imports", "view") || p.can("directory", "create") },
  { title: "Quality Warnings", url: "/admin/quality", icon: AlertTriangle, show: (p) => p.can("moderation", "view") || p.can("directory", "edit") },
  { title: "Discovery & Leads", url: "/admin/discovery-measurement", icon: AlertTriangle, show: (p) => p.can("directory", "edit") },
  { title: "CRM", url: "/admin/crm", icon: Users2, show: (p) => p.can("crm", "view") },
  { title: "Sponsors", url: "/admin/sponsors", icon: Megaphone, show: (p) => p.can("sponsors", "view") },
  { title: "Packages", url: "/admin/packages", icon: Package, show: (p) => p.can("packages", "view") },
  { title: "Revenue", url: "/admin/revenue", icon: DollarSign, show: (p) => p.can("revenue", "view") },
  { title: "Reports", url: "/admin/reports", icon: BarChart3, show: (p) => p.can("reports", "view") },
];

const system: Item[] = [
  { title: "Users & Roles", url: "/admin/users", icon: UserCog, show: (p) => p.can("users", "manage_users") },
  { title: "Taxonomy", url: "/admin/taxonomy", icon: Map, show: (p) => p.can("taxonomy", "view") },
  { title: "Locations", url: "/admin/locations", icon: MapPin, show: (p) => p.can("locations", "view") },
  { title: "Settings", url: "/admin/settings", icon: SettingsIcon, show: (p) => p.can("settings", "manage_settings") },
  { title: "Audit Log", url: "/admin/audit", icon: ScrollText, show: (p) => p.can("audit", "view") },
];

export default function AdminSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const perms = useAdminPermissions();
  const isActive = (path: string) => path === "/admin" ? pathname === "/admin" : pathname.startsWith(path);

  const group = (label: string, items: Item[]) => {
    const visible = items.filter((i) => !i.show || i.show(perms));
    if (visible.length === 0) return null;
    return (
      <SidebarGroup className="py-1">
        {!collapsed && (
          <SidebarGroupLabel className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground/80 px-2 mb-0.5">
            {label}
          </SidebarGroupLabel>
        )}
        <SidebarGroupContent>
          <SidebarMenu className="gap-0.5">
            {visible.map((item) => (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive(item.url)}
                  tooltip={collapsed ? item.title : undefined}
                  className="data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-medium"
                >
                  <NavLink to={item.url} end={item.url === "/admin"} className="flex items-center gap-2.5">
                    <item.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && (
                      <span className="flex-1 truncate flex items-center gap-1.5 text-[13px]">
                        {item.title}
                        {item.soon && <span className="text-[9px] uppercase tracking-wider text-muted-foreground bg-muted px-1 py-px rounded">soon</span>}
                      </span>
                    )}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-border">
      <SidebarContent className="gap-0 py-2">
        {group("Overview", overview)}
        {!collapsed && <div className="mx-3 my-1 h-px bg-border/60" />}
        {group("Content", content)}
        {!collapsed && <div className="mx-3 my-1 h-px bg-border/60" />}
        {group("Community", community)}
        {!collapsed && <div className="mx-3 my-1 h-px bg-border/60" />}
        {group("Operations", ops)}
        {!collapsed && <div className="mx-3 my-1 h-px bg-border/60" />}
        {group("System", system)}
      </SidebarContent>
    </Sidebar>
  );
}
