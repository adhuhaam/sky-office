import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Users, Search, Loader2, Eye, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  apiFetch,
  passportQuery,
  type Passport,
  type Company,
  type Client,
  ApiError,
} from "@/lib/api";
import { formatXpatDate, useXpatWorkPermit } from "@/lib/xpat";
import {
  WpStatusBadge,
  XpatInfoPanel,
  XpatLoadingSkeleton,
  XpatPhoto,
} from "@/components/xpat-panel";
import { useHasRole } from "@/lib/auth";

const STATUS_LABELS: Record<string, string> = {
  processing: "Processing",
  completed: "OCR Done",
  failed: "Failed",
  applied: "Applied",
  approved: "Approved",
  employed: "Employed",
};

function StatusBadge({ status }: { status: string }) {
  const label = STATUS_LABELS[status] ?? status;
  const cls =
    status === "completed"
      ? "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300"
      : status === "processing"
        ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"
        : "bg-muted text-muted-foreground";
  return (
    <span className={`text-[10px] font-semibold px-2 py-1 rounded whitespace-nowrap ${cls}`}>
      {label.toUpperCase()}
    </span>
  );
}

function PassportRow({
  passport,
  onEdit,
  onDelete,
  canDelete,
}: {
  passport: Passport;
  onEdit: () => void;
  onDelete: () => void;
  canDelete: boolean;
}) {
  const wp = passport.workPermitNumber ?? null;
  const pp = passport.passportNumber ?? null;
  const hasXpat = !!(wp && pp);
  const { data: xpat, loading: xpatLoading } = useXpatWorkPermit(wp, pp);

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-start gap-3">
          {hasXpat ? (
            xpatLoading ? (
              <Skeleton className="h-10 w-10 rounded-full shrink-0" />
            ) : (
              <XpatPhoto xpat={xpat} name={passport.fullName} size="sm" />
            )
          ) : (
            <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-xs text-muted-foreground shrink-0">
              —
            </div>
          )}
          <div>
            <p className="font-medium text-sm uppercase">{passport.fullName ?? "—"}</p>
            <p className="font-mono text-xs text-muted-foreground">{passport.passportNumber ?? "—"}</p>
            {wp && <p className="font-mono text-xs text-muted-foreground">WP: {wp}</p>}
            <div className="mt-1">
              {!hasXpat ? (
                <span className="text-[10px] text-muted-foreground">No WP# — Xpat unavailable</span>
              ) : xpatLoading ? (
                <Skeleton className="h-4 w-24 mt-1" />
              ) : xpat ? (
                <div className="flex flex-wrap items-center gap-2">
                  <WpStatusBadge xpat={xpat} />
                  {xpat.workPermitExpiry && (
                    <span className="text-[10px] text-muted-foreground">
                      Exp: {formatXpatDate(xpat.workPermitExpiry)}
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {passport.companyName ?? <span className="italic">No company</span>}
        {" → "}
        {passport.clientName ?? <span className="italic">Unallocated</span>}
      </TableCell>
      <TableCell>
        <StatusBadge status={passport.status} />
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/employees/${passport.id}`}>
              <Eye className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
          </Button>
          {canDelete && (
            <Button variant="ghost" size="sm" onClick={onDelete}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function EditXpatPreview({
  workPermitNumber,
  passportNumber,
}: {
  workPermitNumber: string;
  passportNumber: string | null;
}) {
  const wp = workPermitNumber.trim();
  const pp = passportNumber?.trim() ?? "";
  const hasXpat = !!(wp && pp);
  const { data: xpat, loading: xpatLoading, error: xpatError } = useXpatWorkPermit(
    hasXpat ? wp : null,
    hasXpat ? pp : null,
  );

  if (!wp) {
    return (
      <p className="text-sm text-muted-foreground border rounded-lg p-4 bg-muted/30">
        Add a work permit number above to load Xpat immigration data.
      </p>
    );
  }

  if (!pp) {
    return (
      <p className="text-sm text-muted-foreground border rounded-lg p-4 bg-muted/30">
        Passport number is required for Xpat lookup.
      </p>
    );
  }

  if (xpatLoading) return <XpatLoadingSkeleton fields={6} />;
  if (xpatError) return <p className="text-sm text-destructive">{xpatError}</p>;
  if (!xpat) return <p className="text-sm text-muted-foreground">No Xpat data found.</p>;

  return (
    <div className="border rounded-lg p-4 bg-muted/20 max-h-[50vh] overflow-y-auto">
      <XpatInfoPanel
        xpat={xpat}
        workPermitNumber={wp}
        passportNumber={pp}
        showCard={false}
      />
    </div>
  );
}

export function MasterListPage() {
  const isAdmin = useHasRole("admin", "superuser");
  const { toast } = useToast();
  const [rows, setRows] = useState<Passport[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [nationalityFilter, setNationalityFilter] = useState("all");
  const [editRow, setEditRow] = useState<Passport | null>(null);
  const [editForm, setEditForm] = useState({
    status: "",
    companyId: "",
    clientId: "",
    workPermitNumber: "",
    agent: "",
    employeeType: "casual",
  });
  const [saving, setSaving] = useState(false);

  const query = useMemo(
    () =>
      passportQuery({
        search: search || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        nationality: nationalityFilter !== "all" ? nationalityFilter : undefined,
      }),
    [search, statusFilter, nationalityFilter],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [passports, cos, cls] = await Promise.all([
        apiFetch<Passport[]>(`/passports${query}`),
        isAdmin ? apiFetch<Company[]>("/companies") : Promise.resolve([] as Company[]),
        isAdmin ? apiFetch<Client[]>("/clients") : Promise.resolve([] as Client[]),
      ]);
      setRows(passports);
      setCompanies(cos);
      setClients(cls);
    } catch (err) {
      toast({
        title: "Failed to load",
        description: err instanceof ApiError ? err.message : "",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [query, isAdmin, toast]);

  useEffect(() => {
    load();
  }, [load]);

  function openEdit(p: Passport) {
    setEditRow(p);
    setEditForm({
      status: p.status,
      companyId: p.companyId ? String(p.companyId) : "",
      clientId: p.clientId ? String(p.clientId) : "",
      workPermitNumber: p.workPermitNumber ?? "",
      agent: p.agent ?? "",
      employeeType: p.employeeType,
    });
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editRow) return;
    setSaving(true);
    try {
      await apiFetch(`/passports/${editRow.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: editForm.status,
          companyId: editForm.companyId ? Number(editForm.companyId) : null,
          clientId: editForm.clientId ? Number(editForm.clientId) : null,
          workPermitNumber: editForm.workPermitNumber || null,
          agent: editForm.agent || null,
          employeeType: editForm.employeeType,
        }),
      });
      toast({ title: "Updated" });
      setEditRow(null);
      load();
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete this candidate record?")) return;
    try {
      await apiFetch(`/passports/${id}`, { method: "DELETE" });
      toast({ title: "Deleted" });
      load();
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "",
        variant: "destructive",
      });
    }
  }

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        icon={Users}
        title="Master List"
        description="All candidates — passport details, Xpat work permit status, and allocation."
        action={
          <Button asChild>
            <Link href="/upload">+ Upload passport</Link>
          </Button>
        }
      />

      <Card className="border-card-border shadow-sm">
        <CardHeader className="py-4 border-b">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search name, passport #, work permit…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={nationalityFilter} onValueChange={setNationalityFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Nationality" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All nationalities</SelectItem>
                <SelectItem value="bangladesh">Bangladesh</SelectItem>
                <SelectItem value="india">India</SelectItem>
                <SelectItem value="nepal">Nepal</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="completed">OCR Done</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="employed">Employed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Company → Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    No candidates yet —{" "}
                    <Link href="/upload" className="text-primary underline">
                      upload a passport
                    </Link>
                    .
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((p) => (
                  <PassportRow
                    key={p.id}
                    passport={p}
                    onEdit={() => openEdit(p)}
                    onDelete={() => remove(p.id)}
                    canDelete={isAdmin}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editRow} onOpenChange={(o) => !o && setEditRow(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit candidate</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <Label>Status</Label>
              <Select
                value={editForm.status}
                onValueChange={(v) => setEditForm({ ...editForm, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isAdmin && (
              <>
                <div>
                  <Label>Company</Label>
                  <Select
                    value={editForm.companyId || "none"}
                    onValueChange={(v) =>
                      setEditForm({ ...editForm, companyId: v === "none" ? "" : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {companies.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Client allocation</Label>
                  <Select
                    value={editForm.clientId || "none"}
                    onValueChange={(v) =>
                      setEditForm({ ...editForm, clientId: v === "none" ? "" : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Unallocated" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unallocated</SelectItem>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div>
              <Label>Work permit #</Label>
              <Input
                value={editForm.workPermitNumber}
                onChange={(e) => setEditForm({ ...editForm, workPermitNumber: e.target.value })}
                placeholder="e.g. WP00595305"
              />
            </div>
            <div>
              <Label>Agent</Label>
              <Input
                value={editForm.agent}
                onChange={(e) => setEditForm({ ...editForm, agent: e.target.value })}
              />
            </div>

            {editRow && (
              <div className="space-y-2">
                <Label>Xpat / immigration preview</Label>
                <EditXpatPreview
                  workPermitNumber={editForm.workPermitNumber}
                  passportNumber={editRow.passportNumber}
                />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditRow(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
