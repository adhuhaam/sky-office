import { useCallback, useEffect, useState } from "react";
import { DollarSign, Loader2, Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, type SalaryRecord, ApiError } from "@/lib/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const emptyForm = {
  employeeName: "",
  month: String(new Date().getMonth() + 1),
  year: String(new Date().getFullYear()),
  basicSalary: "0",
  foodAllowance: "0",
  transportAllowance: "0",
  otherAllowances: "0",
  deductions: "0",
  otherExpenses: "0",
  clientSalary: "0",
  daysWorked: "0",
  status: "draft" as "draft" | "confirmed",
  notes: "",
};

export function SalaryPage() {
  const { toast } = useToast();
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMonth, setFilterMonth] = useState(String(new Date().getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SalaryRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRecords(await apiFetch<SalaryRecord[]>(`/salary-records?month=${filterMonth}&year=${filterYear}`));
    } catch (err) {
      toast({ title: "Failed to load", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally { setLoading(false); }
  }, [filterMonth, filterYear, toast]);

  useEffect(() => { load(); }, [load]);

  const totalNet = records.reduce((s, r) => s + Number(r.netSalary), 0);

  function openCreate() { setEditing(null); setForm(emptyForm); setDialogOpen(true); }
  function openEdit(r: SalaryRecord) {
    setEditing(r);
    setForm({
      employeeName: r.employeeName,
      month: String(r.month),
      year: String(r.year),
      basicSalary: r.basicSalary,
      foodAllowance: r.foodAllowance,
      transportAllowance: r.transportAllowance,
      otherAllowances: r.otherAllowances,
      deductions: r.deductions,
      otherExpenses: r.otherExpenses,
      clientSalary: r.clientSalary,
      daysWorked: String(r.daysWorked),
      status: r.status as "draft" | "confirmed",
      notes: r.notes ?? "",
    });
    setDialogOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        ...form,
        month: Number(form.month),
        year: Number(form.year),
        daysWorked: Number(form.daysWorked),
      };
      if (editing) await apiFetch(`/salary-records/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await apiFetch("/salary-records", { method: "POST", body: JSON.stringify(body) });
      toast({ title: editing ? "Record updated" : "Record created" });
      setDialogOpen(false);
      load();
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function remove(id: number) {
    if (!confirm("Delete this salary record?")) return;
    try { await apiFetch(`/salary-records/${id}`, { method: "DELETE" }); toast({ title: "Deleted" }); load(); }
    catch (err) { toast({ title: "Delete failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" }); }
  }

  return (
    <div>
      <PageHeader icon={DollarSign} title="Salary Generator" description="Generate monthly salary records (passport linking comes in Phase 2)"
        action={<Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" />Generate record</Button>} />

      <div className="flex flex-wrap gap-3 mb-6">
        <Select value={filterMonth} onValueChange={setFilterMonth}>
          <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
        </Select>
        <Input className="w-24" value={filterYear} onChange={(e) => setFilterYear(e.target.value)} />
        <div className="rounded-xl border border-card-border bg-card px-4 py-2">
          <p className="text-xs text-muted-foreground">Total net</p>
          <p className="text-lg font-bold">{totalNet.toFixed(2)}</p>
        </div>
        <div className="rounded-xl border border-card-border bg-card px-4 py-2">
          <p className="text-xs text-muted-foreground">Records</p>
          <p className="text-lg font-bold">{records.length}</p>
        </div>
      </div>

      {loading ? <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div> : (
        <div className="overflow-x-auto rounded-2xl border border-card-border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="bg-muted/40 border-b border-border">
              <th className="text-left p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Employee</th>
              <th className="text-left p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Period</th>
              <th className="text-right p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Net salary</th>
              <th className="text-left p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Status</th>
              <th className="text-right p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-border">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-muted/10">
                  <td className="p-4 font-medium">{r.employeeName}</td>
                  <td className="p-4 text-muted-foreground">{MONTHS[r.month - 1]} {r.year}</td>
                  <td className="p-4 text-right font-medium">{Number(r.netSalary).toFixed(2)}</td>
                  <td className="p-4 capitalize"><span className={`text-xs px-2 py-0.5 rounded-full ${r.status === "confirmed" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{r.status}</span></td>
                  <td className="p-4 text-right">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit salary record" : "Generate salary record"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div><Label>Employee name *</Label><Input value={form.employeeName} onChange={(e) => setForm({ ...form, employeeName: e.target.value })} required placeholder="Enter employee name manually until passport OCR" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Month</Label>
                <Select value={form.month} onValueChange={(v) => setForm({ ...form, month: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Year</Label><Input value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} /></div>
              <div><Label>Days worked</Label><Input value={form.daysWorked} onChange={(e) => setForm({ ...form, daysWorked: e.target.value })} /></div>
            </div>
            {(["basicSalary", "foodAllowance", "transportAllowance", "otherAllowances", "deductions", "otherExpenses", "clientSalary"] as const).map((field) => (
              <div key={field}><Label className="capitalize">{field.replace(/([A-Z])/g, " $1")}</Label>
                <Input value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} /></div>
            ))}
            <div><Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as "draft" | "confirmed" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="confirmed">Confirmed</SelectItem></SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
