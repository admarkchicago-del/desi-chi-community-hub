import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Menu, User, LogOut, ShieldCheck, LayoutDashboard, UserCircle,
  FileText, Bell, Bookmark, Settings, LifeBuoy, Plus,
} from "lucide-react";
import LocationPicker from "@/components/directory/LocationPicker";
import { Button } from "@/components/ui/button";
import {
  Sheet, SheetContent, SheetTrigger, SheetClose, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

import logo from "@/assets/desiherald-logo-new.png";

const navLinks = [
  { label: "Home", to: "/" },
  { label: "Directory", to: "/directory" },
  { label: "Marketplace", to: "/marketplace" },
  { label: "News", to: "/news" },
  { label: "Reels", to: "/reels" },
  { label: "DesiHeraldTV", to: "/videos" },
  { label: "Events", to: "/events" },
  { label: "Jobs", to: "/jobs" },
  { label: "Deals", to: "/deals" },
];

const Header = () => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const handleSignOut = async () => { try { await signOut(); } catch { toast.error("Signed out in this tab. Sign-out could not be confirmed with the server; sign out again when online."); } navigate("/"); };

  const isEventsPage = pathname.startsWith("/events") || pathname.startsWith("/organizer/events") || pathname.startsWith("/admin/events");
  const isJobsPage = pathname.startsWith("/jobs") || pathname.startsWith("/employer") || pathname.startsWith("/admin/jobs");
  const isDirectoryPage = pathname.startsWith("/directory");
  const isMarketplacePage = pathname.startsWith("/marketplace");
  const isNewsPage = pathname.startsWith("/news");
  const isVideosPage = pathname.startsWith("/videos");
  const isDealsPage = pathname.startsWith("/deals");
  const postButton = isJobsPage
    ? { label: "Post a Job", to: "/jobs/post" }
    : isEventsPage
    ? { label: "Post Event", to: "/events/submit" }
    : isDirectoryPage
    ? { label: "List your Business", to: "/directory/new" }
    : isMarketplacePage
    ? { label: "Post an AD", to: "/marketplace/new" }
    : isNewsPage
    ? { label: "Submit a Story", to: "/news/submit" }
    : isVideosPage
    ? { label: "Submit a Video", to: "/videos/submit" }
    : isDealsPage
    ? { label: "Submit a Deal", to: "/deals/submit" }
    : { label: "Post Your Need", to: "/post-your-need" };

  const metadataName: unknown = user?.user_metadata?.display_name;
  const displayName = typeof metadataName === "string" && metadataName ? metadataName : (user?.email?.split("@")[0] ?? "");
  const initials = (displayName || user?.email || "U")
    .split(/[\s@.]+/).filter(Boolean).slice(0, 2)
    .map((s) => s[0]?.toUpperCase()).join("");

  // First-run nudge to discover the dashboard
  useEffect(() => {
    if (!user) return;
    if (pathname !== "/") return;
    const key = "dh:dashboard:seen";
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
    const t = setTimeout(() => {
      toast("Your DesiHerald dashboard is ready", {
        description: "Manage posts, messages, saved items and more.",
        action: { label: "Open", onClick: () => navigate("/dashboard") },
      });
    }, 800);
    return () => clearTimeout(t);
  }, [user, pathname, navigate]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="container flex h-16 md:h-20 items-center gap-2">
        <Link to="/" className="flex items-center gap-3 shrink-0">
          <img
            src={logo}
            alt="DesiHerald — The South Asian Community Network"
            className="h-8 sm:h-10 w-32 sm:w-40 object-contain text-sm"
          />
        </Link>
        <LocationPicker compact className="hidden md:flex" />

        <nav aria-label="Primary navigation" className="public-primary-nav items-center gap-0 min-w-0 shrink-0">
          {navLinks.map((l) => (
            <Link
              key={l.label}
              to={l.to}
              aria-current={(l.to === "/" ? pathname === "/" : pathname === l.to || pathname.startsWith(`${l.to}/`)) ? "page" : undefined}
              className="public-nav-link px-2 font-medium text-foreground/80 hover:text-primary aria-[current=page]:text-primary aria-[current=page]:bg-muted transition-smooth rounded-md hover:bg-muted"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto" />

        <div className="flex items-center gap-2 shrink-0">
          {user && !isAdmin && (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden md:inline-flex public-dashboard-link"
            >
              <Link to="/dashboard">
                <LayoutDashboard className="h-4 w-4" /><span className="public-dashboard-label">Dashboard</span>
              </Link>
            </Button>
          )}

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full relative"
                  aria-label="Account menu"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs bg-primary/10 text-primary">
                      {initials || "U"}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="py-2">
                  <div className="font-medium truncate">{displayName || "Member"}</div>
                  <div className="text-xs text-muted-foreground truncate font-normal">
                    {user.email}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/dashboard">
                    <LayoutDashboard className="h-4 w-4 mr-2" /> My Dashboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/profile">
                    <UserCircle className="h-4 w-4 mr-2" /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/my-posts">
                    <FileText className="h-4 w-4 mr-2" /> My Posts &amp; Listings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/notifications" className="flex items-center justify-between w-full">
                    <span className="flex items-center">
                      <Bell className="h-4 w-4 mr-2" /> Notifications
                    </span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/saved">
                    <Bookmark className="h-4 w-4 mr-2" /> Saved Items
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/settings">
                    <Settings className="h-4 w-4 mr-2" /> Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/support">
                    <LifeBuoy className="h-4 w-4 mr-2" /> Help &amp; Support
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate("/admin")}>
                      <ShieldCheck className="h-4 w-4 mr-2" /> Moderation
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="text-rose-600 focus:text-rose-600"
                >
                  <LogOut className="h-4 w-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
              <Link to="/auth"><User className="h-4 w-4" /> Sign in</Link>
            </Button>
          )}

          <Button asChild variant="hero" size="sm" className="hidden sm:inline-flex">
            <Link to={postButton.to}>{postButton.label}</Link>
          </Button>

          <Button asChild variant="hero" size="sm" className="sm:hidden">
            <Link to={postButton.to}><Plus className="h-4 w-4" /></Link>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="public-menu-trigger" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[80%] sm:max-w-sm p-0 flex flex-col">
              <SheetHeader className="p-5 border-b border-border/60">
                <SheetTitle className="flex items-center gap-2">
                  <img src={logo} alt="DesiHerald" className="h-8 w-auto object-contain" />
                </SheetTitle>
                <SheetDescription className="sr-only">Browse DesiHerald sections and manage your account.</SheetDescription>
              </SheetHeader>

              {user && (
                <div className="p-5 border-b border-border/60 bg-muted/30">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="text-sm bg-primary/10 text-primary">
                        {initials || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="font-medium truncate">{displayName || "Member"}</div>
                      <div className="text-xs text-muted-foreground truncate">{user.email}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <SheetClose asChild>
                      <Link
                        to="/dashboard"
                        className="flex items-center gap-2 px-3 py-2 rounded-md bg-background border text-sm font-medium hover:bg-muted"
                      >
                        <LayoutDashboard className="h-4 w-4" /> Dashboard
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link
                        to="/dashboard/profile"
                        className="flex items-center gap-2 px-3 py-2 rounded-md bg-background border text-sm font-medium hover:bg-muted"
                      >
                        <UserCircle className="h-4 w-4" /> Profile
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link
                        to="/dashboard/my-posts"
                        className="flex items-center gap-2 px-3 py-2 rounded-md bg-background border text-sm font-medium hover:bg-muted"
                      >
                        <FileText className="h-4 w-4" /> My Posts
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link
                        to="/dashboard/notifications"
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-background border text-sm font-medium hover:bg-muted"
                      >
                        <span className="flex items-center gap-2">
                          <Bell className="h-4 w-4" /> Alerts
                        </span>
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link
                        to="/dashboard/settings"
                        className="flex items-center gap-2 px-3 py-2 rounded-md bg-background border text-sm font-medium hover:bg-muted"
                      >
                        <Settings className="h-4 w-4" /> Settings
                      </Link>
                    </SheetClose>
                  </div>
                </div>
              )}

              <nav className="flex-1 overflow-y-auto py-2">
                <ul className="flex flex-col">
                  {navLinks.map((l) => (
                    <li key={l.label}>
                      <SheetClose asChild>
                        <Link
                          to={l.to}
                          aria-current={(l.to === "/" ? pathname === "/" : pathname === l.to || pathname.startsWith(`${l.to}/`)) ? "page" : undefined}
                          className="flex items-center justify-between px-5 py-3.5 text-base font-medium text-foreground hover:bg-muted hover:text-primary transition-smooth border-b border-border/40"
                        >
                          {l.label}
                        </Link>
                      </SheetClose>
                    </li>
                  ))}
                  {user && isAdmin && (
                    <li>
                      <SheetClose asChild>
                        <Link
                          to="/admin"
                          className="flex items-center gap-2 px-5 py-3.5 text-base font-medium text-foreground hover:bg-muted hover:text-primary transition-smooth border-b border-border/40"
                        >
                          <ShieldCheck className="h-4 w-4" /> Moderation
                        </Link>
                      </SheetClose>
                    </li>
                  )}
                </ul>
              </nav>
              <div className="p-5 border-t border-border/60 flex flex-col gap-2">
                {user ? (
                  <Button variant="outline" size="sm" className="w-full" onClick={handleSignOut}>
                    <LogOut className="h-4 w-4" /> Sign out
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link to="/auth"><User className="h-4 w-4" /> Sign in</Link>
                  </Button>
                )}
                <Button asChild variant="hero" size="sm" className="w-full" onClick={() => setOpen(false)}>
                  <Link to={postButton.to}>{postButton.label}</Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

export default Header;
