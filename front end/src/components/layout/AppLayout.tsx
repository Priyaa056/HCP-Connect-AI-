import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  MessageSquarePlus,
  History,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  Sparkles,
  Bell,
  Search,
} from "lucide-react";
import type { ReactNode } from "react";
import { useAppDispatch, useAppSelector } from "@/store";
import { toggleSidebar } from "@/store/slices/uiSlice";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type NavItem = {
  to: "/" | "/hcps" | "/log" | "/history" | "/follow-ups";
  label: string;
  icon: typeof LayoutDashboard;
  highlight?: boolean;
};
const NAV: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/hcps", label: "HCP Directory", icon: Users },
  { to: "/log", label: "Log Interaction", icon: MessageSquarePlus, highlight: true },
  { to: "/history", label: "Interaction History", icon: History },
  { to: "/follow-ups", label: "Follow-ups", icon: CalendarClock },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const collapsed = useAppSelector((s) => s.ui.sidebarCollapsed);
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const pathname = useRouterState({ select: (r) => r.location.pathname });

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={cn(
          "sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-navy-muted bg-navy text-navy-foreground transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-navy-muted px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-card">
            <Stethoscope className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight">HCP Connect</div>
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-teal">
                <Sparkles className="h-3 w-3" /> AI
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => {
            const active = pathname === item.to || (item.to !== "/" && pathname.startsWith(item.to));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-card"
                    : "text-navy-foreground/80 hover:bg-navy-muted hover:text-navy-foreground",
                  collapsed && "justify-center px-2",
                )}
                title={collapsed ? item.label : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.highlight && !active && (
                  <span className="ml-auto rounded-full bg-teal/20 px-1.5 py-0.5 text-[10px] font-semibold text-teal">
                    AI
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <button
          onClick={() => dispatch(toggleSidebar())}
          className="m-3 flex items-center justify-center gap-2 rounded-md border border-navy-muted px-2 py-2 text-xs text-navy-foreground/80 hover:bg-navy-muted"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <>
            <ChevronLeft className="h-4 w-4" /> Collapse
          </>}
        </button>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/80 px-4 backdrop-blur md:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => dispatch(toggleSidebar())}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              placeholder="Search HCPs, interactions, products…"
              className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/log"
              className="hidden items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-card hover:bg-primary/90 sm:inline-flex"
            >
              <MessageSquarePlus className="h-4 w-4" /> Log Interaction
            </Link>
            <button className="relative rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
              <Bell className="h-5 w-5" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />
            </button>
            <div className="flex items-center gap-2">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {user?.name.split(" ").map((n) => n[0]).join("") ?? "U"}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-right leading-tight sm:block">
                <div className="text-sm font-medium">{user?.name}</div>
                <div className="text-xs text-muted-foreground">{user?.role}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
