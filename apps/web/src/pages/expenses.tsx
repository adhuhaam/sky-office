import { useCallback, useEffect, useMemo, useState } from "react";
import { Wallet, Loader2, Plus, Trash2, Pencil, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, type Expense, type ExpenseCategory, ApiError } from "@/lib/api";
import { categoryDotStyle, getCategoryColor } from "@/lib/category-colors";

function fmtMVR(n: number): string {
  return `MVR ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function ExpensesPage() {
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState({ categoryId: "", amount: "", expenseDate: "", remarks: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ex, cats] = await Promise.all([
        apiFetch<Expense[]>("/expenses"),
        apiFetch<ExpenseCategory[]>("/expense-categories"),
      ]);
      setExpenses(ex);
      setCategories(cats);
    } catch (err) {
      toast({ title: "Failed to load", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    const map = new Map<number, number>();
    for (const e of expenses) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + Number(e.amount));
    return map;
  }, [expenses]);

  const grandTotal = useMemo(
    () => expenses.reduce((s, e) => s + Number(e.amount), 0),
    [expenses],
  );

  const filtered = filterCat === "all" ? expenses : expenses.filter((e) => String(e.categoryId) === filterCat);

  const filteredTotal = useMemo(
    () => filtered.reduce((s, e) => s + Number(e.amount), 0),
    [filtered],
  );

  const categoryById = useMemo(() => {
    const map = new Map<number, ExpenseCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  function toggleFilter(catId: number) {
    const key = String(catId);
    setFilterCat((prev) => (prev === key ? "all" : key));
  }

  function openCreate() {
    setEditing(null);
    setForm({
      categoryId: categories[0] ? String(categories[0].id) : "",
      amount: "",
      expenseDate: new Date().toISOString().slice(0, 10),
      remarks: "",
    });
    setDialogOpen(true);
  }

  function openEdit(e: Expense) {
    setEditing(e);
    setForm({
      categoryId: String(e.categoryId),
      amount: e.amount,
      expenseDate: e.expenseDate ?? "",
      remarks: e.remarks ?? "",
    });
    setDialogOpen(true);
  }

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    setSaving(true);
    try {
      const body = {
        categoryId: Number(form.categoryId),
        amount: form.amount,
        expenseDate: form.expenseDate || null,
        remarks: form.remarks || null,
      };
      if (editing) await apiFetch(`/expenses/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await apiFetch("/expenses", { method: "POST", body: JSON.stringify(body) });
      toast({ title: editing ? "Expense updated" : "Expense added" });
      setDialogOpen(false);
      load();
    } catch (err) {
      toast({ title: "Save failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete this expense?")) return;
    try {
      await apiFetch(`/expenses/${id}`, { method: "DELETE" });
      toast({ title: "Deleted" });
      load();
    } catch (err) {
      toast({ title: "Delete failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    }
  }

  return (
    <div>
      <PageHeader
        icon={Wallet}
        title="Expenses"
        description="Track operational expenses by category"
        action={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add expense
          </Button>
        }
      />

      <div className="mb-6 space-y-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <p className="text-sm text-muted-foreground">
            {filterCat === "all"
              ? `${expenses.length} expense${expenses.length !== 1 ? "s" : ""} · ${fmtMVR(grandTotal)} total`
              : `${filtered.length} shown · ${fmtMVR(filteredTotal)}`}
          </p>
          {filterCat !== "all" && (
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setFilterCat("all")}>
              <X className="h-3.5 w-3.5 mr-1" />
              Clear filter
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCat("all")}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all ${
              filterCat === "all"
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card hover:bg-muted/50"
            }`}
          >
            All
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                filterCat === "all" ? "bg-primary-foreground/20" : "bg-muted"
              }`}
            >
              {fmtMVR(grandTotal)}
            </span>
          </button>

          {categories.map((c) => {
            const def = getCategoryColor(c.color);
            const total = totals.get(c.id) ?? 0;
            const active = filterCat === String(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleFilter(c.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all ${
                  active ? "ring-2 ring-primary ring-offset-2 ring-offset-background shadow-sm" : "hover:opacity-90"
                }`}
                style={{
                  backgroundColor: def.bg,
                  color: def.text,
                  borderColor: active ? def.dot : def.border,
                }}
              >
                <span className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-black/10" style={categoryDotStyle(c.color)} />
                {c.name}
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-semibold"
                  style={{ backgroundColor: `${def.dot}22`, color: def.text }}
                >
                  {fmtMVR(total)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-card-border bg-muted/20 py-16 text-center text-sm text-muted-foreground">
          {expenses.length === 0 ? "No expenses yet. Add your first expense." : "No expenses in this category."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-card-border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="text-left p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Category
                </th>
                <th className="text-left p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Date
                </th>
                <th className="text-right p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Amount
                </th>
                <th className="text-left p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Remarks
                </th>
                <th className="text-right p-4 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((e) => {
                const cat = categoryById.get(e.categoryId);
                const def = getCategoryColor(cat?.color ?? e.categoryColor);
                return (
                  <tr key={e.id} className="hover:bg-muted/10">
                    <td className="p-4">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
                        style={{
                          backgroundColor: def.bg,
                          color: def.text,
                          borderColor: def.border,
                        }}
                      >
                        <span className="h-2 w-2 rounded-full" style={categoryDotStyle(cat?.color ?? e.categoryColor)} />
                        {e.categoryName}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">{e.expenseDate ?? "—"}</td>
                    <td className="p-4 text-right font-semibold tabular-nums">{fmtMVR(Number(e.amount))}</td>
                    <td className="p-4 text-muted-foreground max-w-xs truncate">{e.remarks ?? "—"}</td>
                    <td className="p-4 text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(e)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(e.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit expense" : "Add expense"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div>
              <Label>Category</Label>
              <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={categoryDotStyle(c.color)} />
                        {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Amount (MVR)</Label>
                <Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </div>
              <div>
                <Label>Date</Label>
                <Input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Remarks</Label>
              <Textarea value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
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
