import { useCallback, useEffect, useState } from "react";
import { Building, Eye, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { ClientDetailDialog } from "@/components/client-detail-dialog";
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, type Client, ApiError } from "@/lib/api";
import { useHasRole } from "@/lib/auth";

const emptyForm = { name: "", contactPerson: "", phone: "", email: "", address: "", tin: "", notes: "" };

export function ClientsPage() {
  const isAdmin = useHasRole("admin", "superuser");
  const { toast } = useToast();
  const [rows, setRows] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewClient, setViewClient] = useState<Client | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await apiFetch<Client[]>(`/clients${search ? `?search=${encodeURIComponent(search)}` : ""}`));
    } catch (err) {
      toast({ title: "Failed to load", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => { load(); }, [load]);

  function openCreate() { setEditing(null); setForm(emptyForm); setDialogOpen(true); }
  function openEdit(c: Client) {
    setEditing(c);
    setForm({ name: c.name, contactPerson: c.contactPerson ?? "", phone: c.phone ?? "", email: c.email ?? "", address: c.address ?? "", tin: c.tin ?? "", notes: c.notes ?? "" });
    setDialogOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...form, name: form.name.trim(), contactPerson: form.contactPerson || null, phone: form.phone || null, email: form.email || null, address: form.address || null, tin: form.tin || null, notes: form.notes || null };
      if (editing) await apiFetch(`/clients/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await apiFetch("/clients", { method: "POST", body: JSON.stringify(body) });
      toast({ title: editing ? "Client updated" : "Client created" });
      setDialogOpen(false);
      load();
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function remove(id: number) {
    try {
      await apiFetch(`/clients/${id}`, { method: "DELETE" });
      toast({ title: "Client deleted" });
      load();
    } catch (err) {
      toast({ title: "Delete failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setPendingDelete(null);
    }
  }

  return (
    <div>
      <PageHeader icon={Building} title="Clients" description="Manage client accounts and billing contacts"
        action={isAdmin && <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" />Add client</Button>} />
      <Input placeholder="Search clients…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm mb-4" />
      <DataTableCard loading={loading} empty={!loading && rows.length === 0} emptyMessage="No clients found">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Name</TableHead>
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Contact</TableHead>
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">Email</TableHead>
              <TableHead className="px-4 uppercase text-[11px] tracking-wider">TIN</TableHead>
              <TableHead className="px-4 text-right uppercase text-[11px] tracking-wider">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="px-4 font-medium">{c.name}</TableCell>
                <TableCell className="px-4 text-muted-foreground">{c.contactPerson ?? "—"}</TableCell>
                <TableCell className="px-4 text-muted-foreground">{c.email ?? "—"}</TableCell>
                <TableCell className="px-4 text-muted-foreground">{c.tin ?? "—"}</TableCell>
                <TableCell className="px-4 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => setViewClient(c)}>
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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
      {viewClient && (
        <ClientDetailDialog
          client={viewClient}
          open={!!viewClient}
          onOpenChange={(open) => !open && setViewClient(null)}
        />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit client" : "Add client"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><Label>Contact person</Label><Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div><Label>Address</Label><Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={2} /></div>
            <div><Label>TIN</Label><Input value={form.tin} onChange={(e) => setForm({ ...form, tin: e.target.value })} /></div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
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
            <AlertDialogTitle>Delete client?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the client record.</AlertDialogDescription>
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
