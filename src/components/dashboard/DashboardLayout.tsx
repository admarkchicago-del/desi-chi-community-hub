import { toast } from "sonner";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { Bell, LogOut, User as UserIcon } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import DashboardSidebar from "./DashboardSidebar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import DashboardRoute from "./DashboardRoute";

export default function DashboardLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.user_metadata?.display_name || user?.email || "U")
    .split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s: string) => s[0]?.toUpperCase()).join("");

  const handleSignOut = async () => { try { await signOut(); } catch { toast.error("Signed out in this tab. Sign-out could not be confirmed with the server; sign out again when online."); } navigate("/"); };

  return (
    <DashboardRoute>
      <SidebarProvider>
        <div className="min-h-screen flex w-full bg-muted/30">
          <DashboardSidebar />

          <div className="flex-1 flex flex-col min-w-0">
            <header className="h-14 border-b bg-background sticky top-0 z-30 flex items-center gap-3 px-3 md:px-4">
              <SidebarTrigger />
              <Link to="/" className="font-bold text-secondary tracking-tight">
                Desi<span className="text-primary">Herald</span>
              </Link>
              <span className="hidden md:inline text-xs text-muted-foreground border-l pl-3">My Dashboard</span>

              <div className="ml-auto flex items-center gap-1">
                <Button asChild variant="ghost" size="icon" className="relative">
                  <Link to="/dashboard/notifications" aria-label="Notifications">
                    <Bell className="h-5 w-5" />
                  </Link>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="rounded-full">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials || "U"}</AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="truncate">{user?.email}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild><Link to="/dashboard/profile"><UserIcon className="h-4 w-4 mr-2" />Profile</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link to="/dashboard/settings">Settings</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link to="/">Back to DesiHerald</Link></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="text-rose-600 focus:text-rose-600">
                      <LogOut className="h-4 w-4 mr-2" /> Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="flex-1 p-4 md:p-6 max-w-[1400px] w-full mx-auto">
              <Outlet />
            </main>
          </div>
        </div>
      </SidebarProvider>
    </DashboardRoute>
  );
}
