import React from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  UserCog,
  ShieldCheck,
  LogOut,
  Building2,
  Building,
  Wallet,
  Receipt,
  DollarSign,
  UploadCloud,
  Users,
  Settings,
  FileText,
  KeyRound,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { useSystemBranding } from "@/hooks/use-system-settings";
import leoLogo from "@/assets/x1.png";

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: string[];
};

const ALL_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/upload", label: "Passport Upload", icon: UploadCloud, roles: ["superuser", "admin", "company"] },
  { href: "/master-list", label: "Master List", icon: Users, roles: ["superuser", "admin", "company", "client", "agent", "employee"] },
  { href: "/companies", label: "Companies", icon: Building2, roles: ["superuser", "admin", "company"] },
  { href: "/clients", label: "Clients", icon: Building, roles: ["superuser", "admin"] },
  { href: "/loa", label: "Letter of Appointment", icon: FileText, roles: ["superuser", "admin", "company"] },
  { href: "/billing", label: "Invoices & Quotes", icon: Receipt, roles: ["superuser", "admin", "company", "client"] },
  { href: "/expenses", label: "Expenses", icon: Wallet, roles: ["superuser", "admin"] },
  { href: "/salary", label: "Salary Generator", icon: DollarSign, roles: ["superuser", "admin"] },
  { href: "/passwords", label: "Passwords", icon: KeyRound, roles: ["superuser", "admin"] },
  { href: "/users", label: "User Management", icon: UserCog, roles: ["superuser", "admin"] },
  { href: "/permissions", label: "Permissions", icon: ShieldCheck, roles: ["superuser"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["superuser"] },
];

function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const branding = useSystemBranding();
  const { isMobile, setOpenMobile } = useSidebar();
  const role = user?.role ?? null;

  const handleNavClick = () => {
    if (isMobile) setOpenMobile(false);
  };

  const visibleItems = ALL_NAV_ITEMS.filter(
    (item) => !item.roles || (role && item.roles.includes(role)),
  );

  const overviewItems = visibleItems.filter((i) => i.href === "/");
  const peopleItems = visibleItems.filter((i) => ["/upload", "/master-list"].includes(i.href));
  const operationsItems = visibleItems.filter((i) =>
    ["/companies", "/clients", "/loa", "/billing", "/expenses", "/salary", "/passwords"].includes(i.href),
  );
  const adminItems = visibleItems.filter((i) =>
    ["/users", "/permissions", "/settings"].includes(i.href),
  );

  const groups = [
    { group: "Overview", items: overviewItems },
    ...(peopleItems.length > 0 ? [{ group: "People", items: peopleItems }] : []),
    ...(operationsItems.length > 0 ? [{ group: "Operations", items: operationsItems }] : []),
    ...(adminItems.length > 0 ? [{ group: "Admin", items: adminItems }] : []),
  ].filter((g) => g.items.length > 0);

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <img
          src={branding.logoImage ?? leoLogo}
          alt={branding.appName}
          className="h-10 w-auto max-w-full object-contain"
        />
      </SidebarHeader>

      <SidebarContent>
        {groups.map(({ group, items }) => (
          <SidebarGroup key={group}>
            <SidebarGroupLabel>{group}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map(({ href, label, icon: Icon }) => {
                  const active = href === "/" ? location === "/" : location === href;
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton asChild isActive={active}>
                        <Link href={href} onClick={handleNavClick}>
                          <Icon />
                          <span>{label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3">
        <div className="px-2 py-1 mb-2">
          <p className="text-sm font-medium text-sidebar-foreground truncate">{user?.name}</p>
          <p className="text-xs text-sidebar-foreground/60 truncate">{user?.email}</p>
          {role && (
            <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-sidebar-accent text-sidebar-accent-foreground capitalize">
              {role}
            </span>
          )}
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => logout()}>
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="bg-app-shell min-h-svh">
        <header className="flex h-14 items-center gap-2 border-b border-border/60 bg-background/70 backdrop-blur px-4 md:hidden">
          <SidebarTrigger />
          <span className="text-sm font-semibold">LEO OS</span>
        </header>
        <div className="flex-1 p-4 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
