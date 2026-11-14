import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, UserCircle2, PlusCircle, ListChecks, Bookmark, Bell,
  Building2, Store, Newspaper, Film, Tv, Calendar, Briefcase, Tag,
  MessageSquare, CreditCard, Settings, LifeBuoy,
} from "lucide-react";

import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";

const PRIMARY = [
  { to: "/dashboard",            label: "Dashboard",        icon: LayoutDashboard, end: true },
  { to: "/dashboard/profile",    label: "My Profile",       icon: UserCircle2 },
  { to: "/dashboard/post",       label: "Post Your Need",   icon: PlusCircle },
  { to: "/dashboard/my-posts",   label: "My Posts",         icon: ListChecks },
  { to: "/dashboard/saved",      label: "Saved Items",      icon: Bookmark },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
];

// Phase 2/3 placeholders — routes resolve to a "Coming soon" page.
const VERTICALS = [
  { to: "/dashboard/businesses", label: "Business Directory", icon: Building2 },
  { to: "/dashboard/marketplace", label: "Marketplace",       icon: Store },
  { to: "/dashboard/news",        label: "News",              icon: Newspaper },
  { to: "/dashboard/reels",       label: "Reels",             icon: Film },
  { to: "/dashboard/videos",      label: "Videos / TV",       icon: Tv },
  { to: "/dashboard/events",      label: "Events",            icon: Calendar },
  { to: "/dashboard/jobs",        label: "Jobs",              icon: Briefcase },
  { to: "/dashboard/deals",       label: "Deals",             icon: Tag },
];

const ACCOUNT = [
  { to: "/dashboard/messages",    label: "Messages",           icon: MessageSquare },
  { to: "/dashboard/billing",     label: "Billing & Promotions", icon: CreditCard },
  { to: "/dashboard/settings",    label: "Settings",           icon: Settings },
  { to: "/dashboard/support",     label: "Support",            icon: LifeBuoy },
];

export default function DashboardSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const renderItems = (items: typeof PRIMARY) => (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.to}>
          <SidebarMenuButton asChild>
            <NavLink
              to={item.to}
              end={(item as any).end}
              className={({ isActive }) =>
                `flex items-center gap-2 ${isActive ? "bg-muted text-primary font-medium" : "hover:bg-muted/60"}`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Account</SidebarGroupLabel>}
          <SidebarGroupContent>{renderItems(PRIMARY)}</SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Modules</SidebarGroupLabel>}
          <SidebarGroupContent>{renderItems(VERTICALS)}</SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Manage</SidebarGroupLabel>}
          <SidebarGroupContent>{renderItems(ACCOUNT)}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
