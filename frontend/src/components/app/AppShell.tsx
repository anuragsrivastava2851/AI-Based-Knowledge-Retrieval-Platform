import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  ClipboardCheck,
  Files,
  FlaskConical,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { listDocuments, USE_MOCK } from "@/lib/api";
import { cn } from "@/lib/utils";

const groups = [
  {
    label: "Main",
    items: [
      { to: "/app/chat", label: "Chat", subtitle: "Ask your documents and check the sources", icon: MessageSquareText },
      { to: "/app/documents", label: "Documents", subtitle: "Upload and manage the files answers come from", icon: Files },
    ],
  },
  {
    label: "Insights",
    items: [
      { to: "/app/analytics", label: "Analytics", subtitle: "Questions, confidence and knowledge gaps", icon: BarChart3 },
      { to: "/app/evaluation", label: "Evaluation", subtitle: "How good the answers are, before and after", icon: ClipboardCheck },
    ],
  },
  {
    label: "Help",
    items: [{ to: "/app/about", label: "How it works", subtitle: "The agents behind every answer", icon: Workflow }],
  },
] as const;

const pages = groups.flatMap((g) => g.items);
const STORAGE_KEY = "ka.sidebar.collapsed";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "U";
}

function Avatar({ className }: { className?: string }) {
  const { user } = useAuth();
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-violet-gradient text-sm font-bold text-primary-foreground", className)}>
      {initials(user?.name ?? "Guest")}
    </span>
  );
}

/** Tooltip shown only while the sidebar is an icon rail. */
function RailTip({ show, label, children }: { show: boolean; label: string; children: ReactNode }) {
  if (!show) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function AccountMenu({ children, side }: { children: ReactNode; side: "top" | "bottom" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      {children}
      <DropdownMenuContent align={side === "top" ? "start" : "end"} side={side} className="w-60 rounded-xl">
        <DropdownMenuLabel className="truncate">{user?.email ?? "Browsing without an account"}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(
          [
            ["Profile", UserRound],
            ["Settings", Settings],
          ] as [string, LucideIcon][]
        ).map(([name, Icon]) => (
          <DropdownMenuItem key={name} disabled>
            <Icon className="size-4" aria-hidden="true" />
            {name}
            <span className="badge-pill ml-auto bg-muted text-muted-foreground">Soon</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {user ? (
          <DropdownMenuItem
            onSelect={() => {
              logout();
              void navigate({ to: "/" });
            }}
          >
            <LogOut className="size-4" aria-hidden="true" />
            Logout
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => void navigate({ to: "/login" })}>
            <LogIn className="size-4" aria-hidden="true" />
            Log in
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarContent({ rail = false, onNavigate, onToggle }: { rail?: boolean; onNavigate?: () => void; onToggle?: () => void }) {
  const { user } = useAuth();
  const { domain } = useWorkspace();
  const documents = useQuery({ queryKey: ["documents"], queryFn: () => listDocuments() });
  const counts: Record<string, number | undefined> = { "/app/documents": documents.data?.length };

  return (
    <div className="flex h-full flex-col bg-card">
      <div className={cn("flex h-16 shrink-0 items-center gap-2 px-4", rail && "justify-center px-0")}>
        <Link
          to="/app/chat"
          aria-label="Knowledge Assistant"
          className="flex min-w-0 items-center gap-2.5 rounded-xl"
          {...(onNavigate ? { onClick: onNavigate } : {})}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-gradient text-primary-foreground shadow-soft">
            <MessageSquareText className="size-5" aria-hidden="true" />
          </span>
          {!rail && <span className="truncate text-[0.9375rem] font-bold tracking-tight">Knowledge Assistant</span>}
        </Link>
      </div>

      <div className={cn("px-3", rail && "flex justify-center")}>
        <RailTip show={rail} label={`Workspace: ${domain || "All domains"}`}>
          <div
            className={cn("flex items-center gap-3 rounded-xl border border-app-border bg-app-violet-soft/40 p-2.5", rail && "border-0 bg-transparent p-0")}
            {...(rail ? { tabIndex: 0, role: "note", "aria-label": `Workspace: ${domain || "All domains"}` } : {})}
          >
            <span className="tile size-9">
              <Layers className="size-4.5" aria-hidden="true" />
            </span>
            {!rail && (
              <span className="min-w-0">
                <span className="block text-xs font-medium text-muted-foreground">Current domain</span>
                <span className="block truncate text-sm font-bold">{domain || "All domains"}</span>
              </span>
            )}
          </div>
        </RailTip>
      </div>

      <nav aria-label="App" className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <div key={group.label}>
            {rail ? (
              <div className="mx-auto mb-2 h-px w-6 bg-border" aria-hidden="true" />
            ) : (
              <p className="mb-1.5 px-3 text-[0.6875rem] font-bold tracking-widest text-muted-foreground uppercase">{group.label}</p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const count = counts[item.to];
                return (
                  <li key={item.to}>
                    <RailTip show={rail} label={item.label}>
                      <Link
                        to={item.to}
                        {...(onNavigate ? { onClick: onNavigate } : {})}
                        {...(rail ? { "aria-label": item.label } : {})}
                        className={cn(
                          "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-colors duration-200 hover:bg-app-violet-soft/60 hover:text-foreground data-[status=active]:bg-app-violet-soft data-[status=active]:text-primary",
                          rail && "mx-auto w-10 justify-center px-0",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 -left-3 w-[3px] rounded-r-full bg-violet-gradient opacity-0 transition-opacity duration-200 group-data-[status=active]:opacity-100"
                        />
                        <item.icon className="size-4.5 shrink-0" aria-hidden="true" />
                        {!rail && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                        {!rail && count !== undefined && (
                          <span className="badge-pill bg-card px-2 text-primary shadow-[0_0_0_1px_var(--border)]" aria-label={`${count} documents`}>
                            {count}
                          </span>
                        )}
                      </Link>
                    </RailTip>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("space-y-2 border-t border-app-border p-3", rail && "flex flex-col items-center")}>
        {USE_MOCK && (
          <RailTip show={rail} label="Demo data: sample answers and numbers">
            <div
              className={cn("flex items-center gap-3 rounded-xl bg-warning-soft/60 p-2.5", rail && "bg-transparent p-0")}
              {...(rail ? { tabIndex: 0, role: "note", "aria-label": "Demo data: sample answers and numbers" } : {})}
            >
              <span className="tile tile-peach size-9">
                <FlaskConical className="size-4.5" aria-hidden="true" />
              </span>
              {!rail && (
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-bold">
                    <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
                    Demo data
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">Sample answers and numbers</span>
                </span>
              )}
            </div>
          </RailTip>
        )}

        <AccountMenu side="top">
          <DropdownMenuTrigger
            aria-label="Account menu"
            className={cn(
              "grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl p-2 text-left transition-colors duration-200 hover:bg-app-violet-soft/60",
              rail && "w-auto grid-cols-1 p-0.5",
            )}
          >
            <Avatar />
            {!rail && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{user?.name ?? "Guest"}</span>
                <span className="block truncate text-xs text-muted-foreground">{user?.email ?? "Not signed in"}</span>
              </span>
            )}
          </DropdownMenuTrigger>
        </AccountMenu>

        {onToggle && (
          <RailTip show={rail} label="Expand sidebar">
            <button
              type="button"
              onClick={onToggle}
              aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={rail}
              className={cn(
                "flex h-9 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-colors duration-200 hover:bg-app-violet-soft/60 hover:text-foreground",
                rail && "w-10 justify-center px-0",
              )}
            >
              {rail ? <PanelLeftOpen className="size-4.5" aria-hidden="true" /> : <PanelLeftClose className="size-4.5" aria-hidden="true" />}
              {!rail && "Collapse"}
            </button>
          </RailTip>
        )}
      </div>
    </div>
  );
}

function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Jump to a page of the app.</DialogDescription>
        <Command className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-muted-foreground">
          <CommandInput placeholder="Search pages…" />
          <CommandList>
            <CommandEmpty>Nothing found.</CommandEmpty>
            <CommandGroup heading="Go to">
              {pages.map((item) => (
                <CommandItem
                  key={item.to}
                  value={`${item.label} ${item.subtitle}`}
                  onSelect={() => {
                    onOpenChange(false);
                    void navigate({ to: item.to });
                  }}
                  className="gap-3 rounded-xl py-2.5"
                >
                  <item.icon className="size-4 text-primary" aria-hidden="true" />
                  <span className="font-semibold">{item.label}</span>
                  <span className="truncate text-muted-foreground">{item.subtitle}</span>
                </CommandItem>
              ))}
              <CommandItem
                value="Home page landing"
                onSelect={() => {
                  onOpenChange(false);
                  void navigate({ to: "/" });
                }}
                className="gap-3 rounded-xl py-2.5"
              >
                <Home className="size-4 text-primary" aria-hidden="true" />
                <span className="font-semibold">Home page</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [rail, setRail] = useState(false);
  const { pathname } = useLocation();
  const page = pages.find((item) => pathname.startsWith(item.to));

  // The sidebar remembers whether it was collapsed.
  useEffect(() => {
    setRail(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);
  const toggleRail = () =>
    setRail((value) => {
      localStorage.setItem(STORAGE_KEY, value ? "0" : "1");
      return !value;
    });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearch((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <TooltipProvider delayDuration={150}>
      <div
        className="bg-app min-h-dvh transition-[grid-template-columns] duration-200 lg:grid lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)]"
        style={{ "--sidebar-w": rail ? "4.5rem" : "16.5rem" } as React.CSSProperties}
      >
        <aside className="sticky top-0 z-40 hidden h-dvh overflow-hidden border-r border-app-border shadow-soft lg:block">
          <SidebarContent rail={rail} onToggle={toggleRail} />
        </aside>

        <Sheet open={drawer} onOpenChange={setDrawer}>
          <SheetContent side="left" className="w-[16.5rem] p-0" aria-describedby={undefined}>
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SidebarContent onNavigate={() => setDrawer(false)} />
          </SheetContent>
        </Sheet>

        <div className="min-w-0">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-app-border bg-card/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-app-border bg-card transition-colors duration-200 hover:bg-app-violet-soft lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base leading-tight font-semibold tracking-tight sm:text-lg">{page?.label ?? "Knowledge Assistant"}</h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">{page?.subtitle ?? "Ask your documents anything"}</p>
            </div>

            <button
              type="button"
              onClick={() => setSearch(true)}
              aria-label="Search"
              className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-app-border bg-card px-3 text-sm text-muted-foreground transition-colors duration-200 hover:border-primary/40 md:w-60"
            >
              <Search className="size-4" aria-hidden="true" />
              <span className="hidden flex-1 text-left md:inline">Search…</span>
              <kbd className="hidden rounded-md border border-app-border bg-muted px-1.5 py-0.5 font-sans text-[0.6875rem] font-semibold md:inline">Ctrl K</kbd>
            </button>

            <Popover>
              <PopoverTrigger
                aria-label="Notifications"
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-app-border bg-card text-muted-foreground transition-colors duration-200 hover:bg-app-violet-soft hover:text-foreground"
              >
                <Bell className="size-4.5" aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 rounded-2xl p-5 text-center">
                <span className="tile mx-auto">
                  <Bell className="size-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold">You're all caught up</p>
                <p className="mt-1 text-sm text-muted-foreground">New notifications will show up here.</p>
              </PopoverContent>
            </Popover>

            <AccountMenu side="bottom">
              <DropdownMenuTrigger aria-label="Your account" className="hidden shrink-0 rounded-full sm:block">
                <Avatar />
              </DropdownMenuTrigger>
            </AccountMenu>
          </header>
          <main>{children}</main>
        </div>

        <SearchDialog open={search} onOpenChange={setSearch} />
      </div>
    </TooltipProvider>
  );
}
