"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import type { LucideIcon } from "lucide-react";
import {
  Building2,
  Calendar,
  Copy,
  FileText,
  Fingerprint,
  Home,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  Monitor,
  Moon,
  PanelLeft,
  ScrollText,
  Search,
  Shield,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useSidebar } from "@/components/ui/sidebar";
import { SIDEBAR_NAV_GROUPS, type UserRole } from "@/lib/navigation";
import { createClient } from "@/utils/supabase/client";

interface SearchDialogProps {
  readonly userRole: string;
}

interface PaletteLinkItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly url: string;
  readonly icon: LucideIcon;
  readonly keywords: readonly string[];
  readonly roles?: readonly UserRole[];
  readonly danger?: boolean;
}

const NAV_METADATA: Record<string, { description: string; keywords: readonly string[] }> = {
  overview: {
    description: "Solver engine, CSV import & readiness checks",
    keywords: ["home", "generate", "solver", "cp-sat", "csv", "upload", "readiness", "kpi", "dashboard"],
  },
  timetable: {
    description: "View, filter, print & export active schedules",
    keywords: ["schedule", "grid", "export", "pdf", "excel", "ical", "google calendar", "classes"],
  },
  student: {
    description: "View your batch timetable & daily classes",
    keywords: ["schedule", "classes", "batch", "timetable", "today"],
  },
  resources: {
    description: "Room occupancy & faculty workload heatmap",
    keywords: ["rooms", "labs", "utilization", "capacity", "faculty", "load", "heatmap"],
  },
  history: {
    description: "Inspect past timetable runs & solver outcomes",
    keywords: ["runs", "past", "logs", "versions", "restore", "archive", "solver"],
  },
  manage: {
    description: "Bulk edit rooms, faculty, workloads & templates",
    keywords: ["data", "rooms", "faculty", "subjects", "workloads", "templates", "import", "edit", "csv"],
  },
  faculty: {
    description: "Faculty profiles, workloads & substitutions",
    keywords: ["teachers", "professors", "workload", "substitute", "swap", "email", "notify"],
  },
  guide: {
    description: "In-app guide, rules & scheduling tips",
    keywords: ["help", "docs", "documentation", "constraints", "rules", "tutorial"],
  },
  settings: {
    description: "Account, institution & security configuration",
    keywords: ["preferences", "account", "config", "profile", "security"],
  },
};

const SETTINGS_ITEMS: readonly PaletteLinkItem[] = [
  {
    id: "settings-profile",
    title: "Profile details",
    description: "Update your name & view institution ID",
    url: "/dashboard/settings#profile",
    icon: User,
    keywords: ["name", "email", "account", "institution id", "profile"],
  },
  {
    id: "settings-password",
    title: "Change password",
    description: "Rotate your account login credentials",
    url: "/dashboard/settings#security",
    icon: Lock,
    keywords: ["password", "credentials", "security", "reset", "update"],
  },
  {
    id: "settings-institution",
    title: "Institution & solver config",
    description: "Active days, hours, lunch slots & penalties",
    url: "/dashboard/settings#institution",
    icon: Building2,
    keywords: ["days", "hours", "lunch", "timezone", "group sizes", "penalties", "seed", "max time", "solver"],
    roles: ["admin"],
  },
  {
    id: "settings-calendar",
    title: "Google Calendar sync",
    description: "Connect or disconnect offline calendar push",
    url: "/dashboard/settings#calendar",
    icon: Calendar,
    keywords: ["google", "calendar", "oauth", "sync", "push", "integration"],
    roles: ["admin"],
  },
  {
    id: "settings-invites",
    title: "Invite links",
    description: "Create & revoke role-locked onboarding links",
    url: "/dashboard/settings#invites",
    icon: Link2,
    keywords: ["invite", "onboarding", "faculty", "student", "role", "link", "token", "revoke"],
    roles: ["admin"],
  },
  {
    id: "settings-magic-links",
    title: "Domain-verified magic links",
    description: "Manage allowed institutional email domains",
    url: "/dashboard/settings#magic-links",
    icon: Mail,
    keywords: ["magic", "link", "passwordless", "otp", "domain", "email", "edu"],
    roles: ["admin"],
  },
  {
    id: "settings-passkeys",
    title: "Passkeys & WebAuthn",
    description: "Register or revoke phishing-resistant passkeys",
    url: "/dashboard/settings#passkeys",
    icon: Fingerprint,
    keywords: ["passkey", "webauthn", "biometric", "touch id", "windows hello", "security key", "mfa"],
    roles: ["admin"],
  },
  {
    id: "settings-audit-log",
    title: "Security audit log",
    description: "Review recent auth, invite & timetable events",
    url: "/dashboard/settings#audit-log",
    icon: ScrollText,
    keywords: ["audit", "events", "logs", "security", "activity", "rate limit", "history"],
    roles: ["admin"],
  },
  {
    id: "settings-danger",
    title: "Danger zone",
    description: "Permanently delete institution & account",
    url: "/dashboard/settings#danger-zone",
    icon: Trash2,
    keywords: ["delete", "remove", "destroy", "wipe", "account", "institution"],
    roles: ["admin"],
    danger: true,
  },
];

const PUBLIC_PAGES: readonly PaletteLinkItem[] = [
  {
    id: "public-home",
    title: "Landing page",
    description: "Return to ShiftSync public homepage",
    url: "/",
    icon: Home,
    keywords: ["home", "landing", "website", "marketing"],
  },
  {
    id: "public-docs",
    title: "Public documentation",
    description: "Constraint rules, formats & overview",
    url: "/docs",
    icon: FileText,
    keywords: ["docs", "documentation", "public", "reference", "constraints", "guide"],
  },
  {
    id: "public-privacy",
    title: "Privacy policy",
    description: "Data handling & storage disclosures",
    url: "/privacy",
    icon: Shield,
    keywords: ["privacy", "policy", "cookies", "data", "legal", "gdpr"],
  },
  {
    id: "public-terms",
    title: "Terms of service",
    description: "Platform usage terms & boundaries",
    url: "/terms",
    icon: KeyRound,
    keywords: ["terms", "service", "tos", "legal", "agreement"],
  },
];

export function SearchDialog({ userRole }: SearchDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { toggleSidebar } = useSidebar();
  const role = userRole as UserRole;
  const supabase = React.useMemo(() => createClient(), []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "j" || e.key === "k") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNavGroups = React.useMemo(
    () =>
      SIDEBAR_NAV_GROUPS.filter((g) => !g.roles || g.roles.includes(role))
        .map((g) => ({
          label: g.label,
          items: g.items.filter((item) => item.roles.includes(role)),
        }))
        .filter((g) => g.items.length > 0),
    [role]
  );

  const visibleSettingsItems = React.useMemo(
    () => SETTINGS_ITEMS.filter((item) => !item.roles || item.roles.includes(role)),
    [role]
  );

  const handleOpenChange = (value: boolean) => {
    setOpen(value);
    if (!value) setQuery("");
  };

  const navigate = (url: string) => {
    handleOpenChange(false);
    const [targetPath, hash] = url.split("#");
    if (hash && pathname === targetPath) {
      const target = document.getElementById(hash);
      if (target) {
        window.history.replaceState(null, "", url);
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    router.push(url);
  };

  const switchTheme = (mode: "light" | "dark" | "system") => {
    handleOpenChange(false);
    setTheme(mode);
  };

  const handleToggleSidebar = () => {
    handleOpenChange(false);
    toggleSidebar();
  };

  const handleCopyUrl = async () => {
    handleOpenChange(false);
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Page link copied to clipboard.");
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const handleSignOut = async () => {
    handleOpenChange(false);
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith("tt_cache_"))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch {
      /* ignore storage errors */
    }
    try {
      localStorage.removeItem("force_tt_refresh");
      Object.keys(localStorage)
        .filter((k) => k.startsWith("pinned_classes_") || k.startsWith("notif_seen_"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore storage errors */
    }
    await supabase.auth.signOut();
    router.push("/login");
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => handleOpenChange(true)}
        className="text-muted-foreground hover:text-foreground h-8 gap-2 px-2.5 font-normal"
      >
        <Search className="size-4" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="bg-muted text-muted-foreground hidden h-5 items-center gap-0.5 rounded border px-1.5 font-sans text-[10px] font-medium select-none sm:inline-flex">
          Ctrl K
        </kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Search ShiftSync"
        description="Jump to pages, settings, security controls, or quick actions."
        className="sm:max-w-lg"
      >
        <Command>
          <CommandInput
            placeholder="Search pages, security, actions..."
            value={query}
            onValueChange={setQuery}
          />
          <CommandList className="max-h-96">
            <CommandEmpty className="py-8 text-center text-sm text-muted-foreground">
              No matching pages or actions found.
            </CommandEmpty>

            {visibleNavGroups.map((group, idx) => (
              <React.Fragment key={group.label}>
                {idx > 0 && <CommandSeparator />}
                <CommandGroup heading={group.label}>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const meta = NAV_METADATA[item.id];
                    const searchValue = [
                      group.label,
                      item.title,
                      meta?.description ?? "",
                      ...(meta?.keywords ?? []),
                    ].join(" ");
                    return (
                      <CommandItem
                        key={item.id}
                        value={searchValue}
                        onSelect={() => navigate(item.url)}
                        className="py-2"
                      >
                        <Icon className="text-muted-foreground shrink-0" />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium leading-tight">{item.title}</span>
                          {meta?.description && (
                            <span className="truncate text-[11px] text-muted-foreground">
                              {meta.description}
                            </span>
                          )}
                        </div>
                        {item.kbd && <CommandShortcut>⌘{item.kbd}</CommandShortcut>}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </React.Fragment>
            ))}

            <CommandSeparator />
            <CommandGroup heading="Settings & Security">
              {visibleSettingsItems.map((item) => {
                const Icon = item.icon;
                const searchValue = [
                  "settings security",
                  item.title,
                  item.description,
                  ...item.keywords,
                ].join(" ");
                return (
                  <CommandItem
                    key={item.id}
                    value={searchValue}
                    onSelect={() => navigate(item.url)}
                    className="py-2"
                  >
                    <Icon
                      className={
                        item.danger ? "text-destructive shrink-0" : "text-muted-foreground shrink-0"
                      }
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span
                        className={
                          item.danger
                            ? "text-destructive truncate font-medium leading-tight"
                            : "truncate font-medium leading-tight"
                        }
                      >
                        {item.title}
                      </span>
                      <span className="truncate text-[11px] text-muted-foreground">
                        {item.description}
                      </span>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>

            <CommandSeparator />
            <CommandGroup heading="Quick Actions">
              <CommandItem
                value="toggle sidebar collapse expand menu navigation"
                onSelect={handleToggleSidebar}
              >
                <PanelLeft className="text-muted-foreground shrink-0" />
                <span>Toggle sidebar</span>
                <CommandShortcut>⌘B</CommandShortcut>
              </CommandItem>
              <CommandItem
                value="copy url link share page address"
                onSelect={() => void handleCopyUrl()}
              >
                <Copy className="text-muted-foreground shrink-0" />
                <span>Copy current page link</span>
              </CommandItem>
              <CommandItem
                value="theme light mode appearance bright"
                onSelect={() => switchTheme("light")}
              >
                <Sun className="text-muted-foreground shrink-0" />
                <span>Switch to light theme</span>
                {theme === "light" && (
                  <CommandShortcut className="text-primary font-medium">Active</CommandShortcut>
                )}
              </CommandItem>
              <CommandItem
                value="theme dark mode appearance night"
                onSelect={() => switchTheme("dark")}
              >
                <Moon className="text-muted-foreground shrink-0" />
                <span>Switch to dark theme</span>
                {theme === "dark" && (
                  <CommandShortcut className="text-primary font-medium">Active</CommandShortcut>
                )}
              </CommandItem>
              <CommandItem
                value="theme system auto appearance default"
                onSelect={() => switchTheme("system")}
              >
                <Monitor className="text-muted-foreground shrink-0" />
                <span>Use system theme</span>
                {theme === "system" && (
                  <CommandShortcut className="text-primary font-medium">Active</CommandShortcut>
                )}
              </CommandItem>
              <CommandItem
                value="sign out log out logout exit account"
                onSelect={() => void handleSignOut()}
              >
                <LogOut className="text-muted-foreground shrink-0" />
                <span>Sign out</span>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />
            <CommandGroup heading="Public & Legal">
              {PUBLIC_PAGES.map((item) => {
                const Icon = item.icon;
                const searchValue = [
                  "public legal",
                  item.title,
                  item.description,
                  ...item.keywords,
                ].join(" ");
                return (
                  <CommandItem
                    key={item.id}
                    value={searchValue}
                    onSelect={() => navigate(item.url)}
                    className="py-2"
                  >
                    <Icon className="text-muted-foreground shrink-0" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium leading-tight">{item.title}</span>
                      <span className="truncate text-[11px] text-muted-foreground">
                        {item.description}
                      </span>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>

          <div className="flex items-center justify-between border-t border-border/70 px-3 py-2 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
            </div>
            <span>⌘K / Ctrl K</span>
          </div>
        </Command>
      </CommandDialog>
    </>
  );
}
