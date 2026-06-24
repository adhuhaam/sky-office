import { useCallback, useEffect, useState } from "react";
import { Building2, Eye, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { CompanyDetailDialog } from "@/components/company-detail-dialog";
import { PageHeader } from "@/components/page-header";
import { DataTableCard } from "@/components/data-table-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, type Company, ApiError } from "@/lib/api";
import { useHasRole } from "@/lib/auth";

const emptyForm = {
  name: "",
  address: "",
  email: "",
  phone: "",
  country: "",
  registrationNumber: "",
  signatoryName: "",
  signatoryDesignation: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountHolder: "",
  bankSwiftCode: "",
};

export function CompaniesPage() {
  const isAdmin = useHasRole("admin", "superuser");
  const { toast } = useToast();
  const [rows, setRows] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewCompany, setViewCompany] = useState<Company | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await apiFetch<Company[]>("/companies"));
    } catch (err) {
      toast({ title: "Failed to load", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(c: Company) {
    setEditing(c);
    setForm({
      name: c.name,
      address: c.address ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      country: c.country ?? "",
      registrationNumber: c.registrationNumber ?? "",
      signatoryName: c.signatoryName ?? "",
      signatoryDesignation: c.signatoryDesignation ?? "",
      bankName: c.bankName ?? "",
      bankAccountNumber: c.bankAccountNumber ?? "",
      bankAccountHolder: c.bankAccountHolder ?? "",
      bankSwiftCode: c.bankSwiftCode ?? "",
    });
    setDialogOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v.trim() || null]),
      );
      body.name = form.name.trim();
      if (editing) {
        await apiFetch(`/companies/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await apiFetch("/companies", { method: "POST", body: JSON.stringify(body) });
      }
      toast({ title: editing ? "Company updated" : "Company created" });
      setDialogOpen(false);
      load();
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    try {
      await apiFetch(`/companies/${id}`, { method: "DELETE" });
      toast({ title: "Company deleted" });
      load();
    } catch (err) {
      toast({ title: "Delete failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setPendingDelete(null);
    }
  }

  const filtered = rows.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    (c.email?.toLowerCase().includes(search.toLowerCase()) ?? false),
  );

  return (
    <div>
      <PageHeader
        icon={Building2}
        title="Companies"
        description="Manage issuer companies, bank details, and signatories"
        action={isAdmin && (
          <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" />Add company</Button>
        )}
      />

      <Input placeholder="Search companies…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm mb-4" />

      <DataTableCard loading={loading} empty={!loading && filtered.length === 0} emptyMessage="No companies found">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Name</TableHead>
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Email</TableHead>
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Phone</TableHead>
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Reg. No.</TableHead>
              <TableHead className="px-4 text-right uppercase text-[11px] tracking-wider">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((c) => (
              <TableRow
                key={c.id}
                className="cursor-pointer"
                onClick={() => setViewCompany(c)}
              >
                <TableCell className="px-4 font-medium">{c.name}</TableCell>
                <TableCell className="px-4 text-muted-foreground">{c.email ?? "—"}</TableCell>
                <TableCell className="px-4 text-muted-foreground">{c.phone ?? "—"}</TableCell>
                <TableCell className="px-4 text-muted-foreground">{c.registrationNumber ?? "—"}</TableCell>
                <TableCell className="px-4 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => setViewCompany(c)}>
                          <Eye className="mr-2 h-4 w-4" />
                          View details
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => openEdit(c)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        {isAdmin && (
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setPendingDelete(c.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>

      {viewCompany && (
        <CompanyDetailDialog
          company={rows.find((c) => c.id === viewCompany.id) ?? viewCompany}
          open={!!viewCompany}
          onOpenChange={(open) => !open && setViewCompany(null)}
          onEdit={(c) => {
            setViewCompany(null);
            openEdit(c);
          }}
          onRefresh={load}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit company" : "Add company"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><Label>Address</Label><Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={2} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Country</Label><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
              <div><Label>Registration No.</Label><Input value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Signatory</Label><Input value={form.signatoryName} onChange={(e) => setForm({ ...form, signatoryName: e.target.value })} /></div>
              <div><Label>Designation</Label><Input value={form.signatoryDesignation} onChange={(e) => setForm({ ...form, signatoryDesignation: e.target.value })} /></div>
            </div>
            <div><Label>Bank name</Label><Input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Account number</Label><Input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} /></div>
              <div><Label>Account holder</Label><Input value={form.bankAccountHolder} onChange={(e) => setForm({ ...form, bankAccountHolder: e.target.value })} /></div>
            </div>
            <div><Label>SWIFT</Label><Input value={form.bankSwiftCode} onChange={(e) => setForm({ ...form, bankSwiftCode: e.target.value })} /></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open) setPendingDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete company?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the company record.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => pendingDelete !== null && remove(pendingDelete)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
