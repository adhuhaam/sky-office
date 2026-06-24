import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  LayoutDashboard,
  Users,
  Building2,
  Building,
  Receipt,
  Wallet,
  DollarSign,
  UploadCloud,
  UserCog,
  ShieldCheck,
  Settings,
  AlertCircle,
  ArrowRight,
  Loader2,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth, useHasRole } from "@/lib/auth";
import {
  apiFetch,
  type AdminUser,
  type BillingDocument,
  type Client,
  type Company,
  type Expense,
  type PassportStats,
} from "@/lib/api";

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function fmtMVR(amount: number): string {
  return `MVR ${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

const STATUS_STYLES: Record<string, string> = {
  processing: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  completed: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300",
  failed: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
};

const ROLE_BADGE: Record<string, string> = {
  superuser: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
  admin: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
};

type DashboardData = {
  stats: PassportStats | null;
  companies: number;
  clients: number;
  invoices: number;
  expensesMtd: number;
  pendingUsers: number;
  blockedUsers: number;
};

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  loading,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  loading?: boolean;
}) {
  return (
    <Card className="border-card-border shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardDescription>{label}</CardDescription>
        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-primary" />
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-20" />
        ) : (
          <>
            <p className="text-2xl font-bold tracking-tight">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function QuickLink({
  href,
  label,
  icon: Icon,
  description,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  description: string;
}) {
  return (
    <Link href={href}>
      <div className="group flex items-start gap-3 rounded-xl border border-card-border bg-card p-4 shadow-sm transition-colors hover:bg-accent/40 hover:border-primary/20">
        <div className="h-9 w-9 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold group-hover:text-primary transition-colors">{label}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary mt-1 shrink-0" />
      </div>
    </Link>
  );
}

function AdminDashboard() {
  const { user } = useAuth();
  const isSuperuser = useHasRole("superuser");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData>({
    stats: null,
    companies: 0,
    clients: 0,
    invoices: 0,
    expensesMtd: 0,
    pendingUsers: 0,
    blockedUsers: 0,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const now = new Date();
      const month = now.getMonth();
      const year = now.getFullYear();

      const [stats, companies, clients, invoices, users, expenses] = await Promise.all([
        apiFetch<PassportStats>("/passports/stats"),
        apiFetch<Company[]>("/companies"),
        apiFetch<Client[]>("/clients"),
        apiFetch<BillingDocument[]>("/billing/documents?kind=invoice"),
        apiFetch<AdminUser[]>("/admin/users"),
        apiFetch<Expense[]>("/expenses"),
      ]);

      const expensesMtd = expenses
        .filter((e) => {
          if (!e.expenseDate) return false;
          const d = new Date(e.expenseDate);
          return d.getMonth() === month && d.getFullYear() === year;
        })
        .reduce((sum, e) => sum + parseFloat(e.amount || "0"), 0);

      setData({
        stats,
        companies: companies.length,
        clients: clients.length,
        invoices: invoices.length,
        expensesMtd,
        pendingUsers: users.filter((u) => !u.isApproved && !u.isBlocked).length,
        blockedUsers: users.filter((u) => u.isBlocked).length,
      });
    } catch {
      // keep partial UI if some endpoints fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const quickLinks = useMemo(() => {
    const links = [
      { href: "/upload", label: "Upload passport", icon: UploadCloud, description: "OCR scan new candidates" },
      { href: "/master-list", label: "Master list", icon: Users, description: "Browse all passports" },
      { href: "/companies", label: "Companies", icon: Building2, description: `${data.companies} registered` },
      { href: "/clients", label: "Clients", icon: Building, description: `${data.clients} active clients` },
      { href: "/billing", label: "Invoices & quotes", icon: Receipt, description: `${data.invoices} invoices` },
      { href: "/expenses", label: "Expenses", icon: Wallet, description: `${fmtMVR(data.expensesMtd)} this month` },
      { href: "/salary", label: "Salary generator", icon: DollarSign, description: "Payroll records" },
      { href: "/users", label: "User management", icon: UserCog, description: "Approve and manage users" },
    ];
    if (isSuperuser) {
      links.push(
        { href: "/permissions", label: "Permissions", icon: ShieldCheck, description: "Role access matrix" },
        { href: "/settings", label: "System settings", icon: Settings, description: "Branding & OCR config" },
      );
    }
    return links;
  }, [data, isSuperuser]);

  const role = user?.role ?? "";
  const roleStyle = ROLE_BADGE[role] ?? "bg-muted text-muted-foreground";

  return (
    <div className="max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center">
            <LayoutDashboard className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {getGreeting()}, {user?.name?.split(" ")[0] ?? "there"}
            </h1>
            <p className="text-sm text-muted-foreground">{formatDate()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={`capitalize border-0 ${roleStyle}`}>{role}</Badge>
          <span className="text-xs text-muted-foreground hidden sm:inline">{user?.email}</span>
        </div>
      </div>

      {(data.pendingUsers > 0 || data.blockedUsers > 0) && (
        <div className="mb-6 flex flex-wrap gap-3">
          {data.pendingUsers > 0 && (
            <Link href="/users">
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>{data.pendingUsers}</strong> user{data.pendingUsers !== 1 ? "s" : ""} awaiting approval
                </span>
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </div>
            </Link>
          )}
          {data.stats && data.stats.processing > 0 && (
            <Link href="/master-list">
              <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 px-4 py-2.5 text-sm text-blue-900 dark:text-blue-200 hover:bg-blue-100 transition-colors">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  <strong>{data.stats.processing}</strong> passport{data.stats.processing !== 1 ? "s" : ""} processing
                </span>
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </div>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
        <StatCard
          label="Passports"
          value={data.stats?.total ?? "—"}
          sub={data.stats ? `${data.stats.completed} OCR done` : undefined}
          icon={FileText}
          loading={loading}
        />
        <StatCard
          label="Processing"
          value={data.stats?.processing ?? "—"}
          sub={data.stats?.failed ? `${data.stats.failed} failed` : "OCR in progress"}
          icon={Clock}
          loading={loading}
        />
        <StatCard label="Companies" value={data.companies} icon={Building2} loading={loading} />
        <StatCard label="Clients" value={data.clients} icon={Building} loading={loading} />
        <StatCard label="Invoices" value={data.invoices} icon={Receipt} loading={loading} />
        <StatCard
          label="Expenses (MTD)"
          value={loading ? "—" : fmtMVR(data.expensesMtd)}
          icon={Wallet}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
        <Card className="border-card-border shadow-sm xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent uploads</CardTitle>
              <CardDescription>Latest passport submissions</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/master-list">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !data.stats?.recentUploads?.length ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                No uploads yet.{" "}
                <Link href="/upload" className="text-primary hover:underline">
                  Upload a passport
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {data.stats.recentUploads.map((p) => (
                  <Link key={p.id} href={`/employees/${p.id}`}>
                    <div className="flex items-center justify-between py-3 hover:bg-accent/30 -mx-2 px-2 rounded-lg transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {p.fullName || p.originalFilename || `Passport #${p.id}`}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {p.passportNumber || "No number yet"} · {p.nationality || "—"}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-1 rounded ml-3 shrink-0 ${
                          STATUS_STYLES[p.status] ?? "bg-muted text-muted-foreground"
                        }`}
                      >
                        {(p.status ?? "unknown").toUpperCase()}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-card-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Passport breakdown</CardTitle>
            <CardDescription>By status and nationality</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-6 w-full" />
                ))}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-teal-600" /> OCR completed
                  </span>
                  <span className="font-semibold">{data.stats?.completed ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4 text-blue-600" /> Processing
                  </span>
                  <span className="font-semibold">{data.stats?.processing ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <XCircle className="h-4 w-4 text-rose-600" /> Failed
                  </span>
                  <span className="font-semibold">{data.stats?.failed ?? 0}</span>
                </div>
                <div className="border-t border-border pt-3 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Bangladeshi</span>
                    <span className="font-medium">{data.stats?.bangladeshi ?? 0}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Indian</span>
                    <span className="font-medium">{data.stats?.indian ?? 0}</span>
                  </div>
                </div>
                {isSuperuser && (
                  <div className="border-t border-border pt-3">
                    <Button asChild variant="outline" size="sm" className="w-full">
                      <Link href="/settings">
                        <Settings className="h-3.5 w-3.5 mr-2" />
                        System settings
                      </Link>
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
          Quick actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {quickLinks.map((link) => (
            <QuickLink key={link.href} {...link} />
          ))}
        </div>
      </div>
    </div>
  );
}

function StaffDashboard() {
  const { user } = useAuth();
  const role = user?.role ?? "";
  const canUpload = ["superuser", "admin", "company"].includes(role);
  const canMasterList = ["superuser", "admin", "company", "client", "agent", "employee"].includes(role);

  return (
    <div className="max-w-5xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <LayoutDashboard className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Welcome back, {user?.name}.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-card-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Your role</CardDescription>
            <CardTitle className="text-xl capitalize">{user?.role}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-card-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Email</CardDescription>
            <CardTitle className="text-lg truncate">{user?.email}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-card-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Status</CardDescription>
            <CardTitle className="text-xl text-primary">Active</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {(canUpload || canMasterList) && (
        <Card className="border-card-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Passport &amp; candidates</CardTitle>
            <CardDescription>Upload passports and manage the master list</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {canUpload && (
              <Button asChild>
                <Link href="/upload">Upload passport</Link>
              </Button>
            )}
            {canMasterList && (
              <Button asChild variant="outline">
                <Link href="/master-list">Master list</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function DashboardPage() {
  const isAdmin = useHasRole("superuser", "admin");

  if (isAdmin) {
    return <AdminDashboard />;
  }

  return <StaffDashboard />;
}
