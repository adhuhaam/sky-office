import { useCallback, useEffect, useRef, useState } from "react";
import {
  Settings,
  Building2,
  Palette,
  BrainCircuit,
  Wallet,
  Cog,
  Save,
  Loader2,
  Upload,
  X,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Check,
  Pencil,
  Tag,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
  type SystemSettings,
  type ExpenseCategory,
  type Expense,
  ApiError,
} from "@/lib/api";
import { applyAccentHuePreview, fetchBranding } from "@/hooks/use-system-settings";
import {
  ACCENT_HUE_PRESETS,
  EXPENSE_CATEGORY_COLORS,
  accentFromHue,
  accentSoftFromHue,
  categoryDotStyle,
  getCategoryColor,
  type CategoryColorId,
} from "@/lib/category-colors";

const LOGO_MAX_BYTES = 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function ColorSwatch({
  color,
  selected,
  onClick,
  size = "md",
}: {
  color: string;
  selected?: boolean;
  onClick?: () => void;
  size?: "sm" | "md" | "lg";
}) {
  const dim = size === "sm" ? "h-6 w-6" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${dim} rounded-full shrink-0 transition-all ring-offset-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        selected ? "ring-2 ring-foreground scale-110" : "ring-1 ring-black/10 hover:scale-105"
      }`}
      style={{ backgroundColor: color }}
      title={color}
    />
  );
}

export function SettingsPage() {
  const [tab, setTab] = useState("system");
  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        icon={Settings}
        title="Settings"
        description="Branding, theme accent, OCR configuration, and expense categories."
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6 h-auto flex-wrap">
          <TabsTrigger value="system" className="gap-2">
            <Cog className="h-4 w-4" /> System
          </TabsTrigger>
          <TabsTrigger value="expenses" className="gap-2">
            <Wallet className="h-4 w-4" /> Expense categories
          </TabsTrigger>
        </TabsList>
        <TabsContent value="system">
          <SystemSection />
        </TabsContent>
        <TabsContent value="expenses">
          <ExpenseCategoriesSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SystemSection() {
  const { toast } = useToast();
  const [data, setData] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    appName: "LEO OS",
    accentHue: 162,
    companyName: "",
    companyAddress: "",
    companyPhone: "",
    companyEmail: "",
    companyWebsite: "",
    companyRegistrationNumber: "",
    logoImage: null as string | null,
    openaiOcrBaseUrl: "",
    openaiOcrModel: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await apiFetch<SystemSettings>("/system/settings");
      setData(s);
      setForm({
        appName: s.appName,
        accentHue: s.accentHue,
        companyName: s.companyName ?? "",
        companyAddress: s.companyAddress ?? "",
        companyPhone: s.companyPhone ?? "",
        companyEmail: s.companyEmail ?? "",
        companyWebsite: s.companyWebsite ?? "",
        companyRegistrationNumber: s.companyRegistrationNumber ?? "",
        logoImage: s.logoImage ?? null,
        openaiOcrBaseUrl: s.openaiOcrBaseUrl ?? "",
        openaiOcrModel: s.openaiOcrModel ?? "",
      });
    } catch (err) {
      toast({
        title: "Failed to load settings",
        description: err instanceof ApiError ? err.message : "",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    applyAccentHuePreview(form.accentHue);
  }, [form.accentHue]);

  async function save() {
    if (!form.appName.trim()) {
      toast({ title: "App name is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        appName: form.appName.trim(),
        accentHue: form.accentHue,
        companyName: form.companyName.trim() || null,
        companyAddress: form.companyAddress.trim() || null,
        companyPhone: form.companyPhone.trim() || null,
        companyEmail: form.companyEmail.trim() || null,
        companyWebsite: form.companyWebsite.trim() || null,
        companyRegistrationNumber: form.companyRegistrationNumber.trim() || null,
        logoImage: form.logoImage,
        openaiOcrBaseUrl: form.openaiOcrBaseUrl.trim() || null,
        openaiOcrModel: form.openaiOcrModel.trim() || null,
      };
      if (apiKey.trim()) body.openaiApiKey = apiKey.trim();

      const updated = await apiFetch<SystemSettings>("/system/settings", {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setData(updated);
      setApiKey("");
      await fetchBranding();
      toast({ title: "Settings saved" });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof ApiError ? err.message : "",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function clearApiKey() {
    try {
      const updated = await apiFetch<SystemSettings>("/system/settings", {
        method: "PATCH",
        body: JSON.stringify({ openaiApiKey: null }),
      });
      setData(updated);
      toast({ title: "API key removed" });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    }
  }

  async function pickLogo(file: File | null) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      toast({ title: "Use PNG, JPEG, or WebP", variant: "destructive" });
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast({ title: "Max 1 MB", variant: "destructive" });
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setForm((f) => ({ ...f, logoImage: dataUrl }));
  }

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const accent = accentFromHue(form.accentHue);
  const accentSoft = accentSoftFromHue(form.accentHue);

  return (
    <div className="space-y-6">
      <Card className="border-card-border shadow-sm overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Cog className="h-4 w-4 text-primary" /> App identity
          </CardTitle>
          <CardDescription>Name and logo shown in the sidebar and browser tab.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-[200px,1fr] gap-6">
            <div className="space-y-3">
              <Label>Logo</Label>
              <div className="h-32 rounded-xl border border-dashed border-border bg-muted/30 flex items-center justify-center overflow-hidden">
                {form.logoImage ? (
                  <img src={form.logoImage} alt="Logo" className="max-h-full max-w-full object-contain p-2" />
                ) : (
                  <span className="text-xs text-muted-foreground">No logo uploaded</span>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => logoRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload
                </Button>
                {form.logoImage && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setForm((f) => ({ ...f, logoImage: null }))}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              <input
                ref={logoRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && pickLogo(e.target.files[0])}
              />
              <p className="text-xs text-muted-foreground">PNG, JPEG, or WebP — max 1 MB.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="appName">App name</Label>
              <Input
                id="appName"
                value={form.appName}
                onChange={(e) => setForm({ ...form, appName: e.target.value })}
                placeholder="LEO OS"
              />
              <p className="text-xs text-muted-foreground">Displayed in the sidebar header and document title.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-card-border shadow-sm overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" /> Theme accent color
          </CardTitle>
          <CardDescription>Primary color for buttons, links, and sidebar highlights.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div
            className="rounded-xl border p-4 flex items-center gap-4"
            style={{ backgroundColor: accentSoft, borderColor: accent }}
          >
            <div className="h-14 w-14 rounded-xl shadow-sm shrink-0" style={{ backgroundColor: accent }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: accentFromHue(form.accentHue, 50, 24) }}>
                Live preview
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Hue {form.accentHue}° — changes apply instantly; save to persist.
              </p>
              <Button size="sm" className="mt-2 h-8" type="button">
                Sample button
              </Button>
            </div>
          </div>

          <div>
            <Label className="mb-3 block">Presets</Label>
            <div className="flex flex-wrap gap-3">
              {ACCENT_HUE_PRESETS.map((p) => (
                <button
                  key={p.hue}
                  type="button"
                  onClick={() => setForm({ ...form, accentHue: p.hue })}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-colors ${
                    form.accentHue === p.hue
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-transparent hover:bg-muted/50"
                  }`}
                >
                  <ColorSwatch
                    color={accentFromHue(p.hue)}
                    selected={form.accentHue === p.hue}
                    size="lg"
                  />
                  <span className="text-[11px] font-medium text-muted-foreground">{p.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="hueSlider">Custom hue</Label>
              <Badge variant="outline" className="font-mono text-xs">
                {form.accentHue}°
              </Badge>
            </div>
            <div
              className="h-3 rounded-full mb-3"
              style={{
                background:
                  "linear-gradient(to right, hsl(0 70% 50%), hsl(60 70% 50%), hsl(120 70% 50%), hsl(180 70% 50%), hsl(240 70% 50%), hsl(300 70% 50%), hsl(360 70% 50%))",
              }}
            />
            <input
              id="hueSlider"
              type="range"
              min={0}
              max={360}
              value={form.accentHue}
              onChange={(e) => setForm({ ...form, accentHue: Number(e.target.value) })}
              className="w-full h-2 rounded-full appearance-none cursor-pointer accent-primary"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-card-border shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" /> Organization
          </CardTitle>
          <CardDescription>Company details used on printed documents and invoices.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Company name</Label>
              <Input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Registration #</Label>
              <Input
                value={form.companyRegistrationNumber}
                onChange={(e) => setForm({ ...form, companyRegistrationNumber: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={form.companyPhone} onChange={(e) => setForm({ ...form, companyPhone: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={form.companyEmail} onChange={(e) => setForm({ ...form, companyEmail: e.target.value })} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Website</Label>
              <Input
                value={form.companyWebsite}
                onChange={(e) => setForm({ ...form, companyWebsite: e.target.value })}
                placeholder="https://"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Address</Label>
            <Textarea
              rows={2}
              value={form.companyAddress}
              onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-card-border shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <BrainCircuit className="h-4 w-4 text-primary" /> Passport OCR (OpenAI)
          </CardTitle>
          <CardDescription>GPT vision model for automatic passport field extraction.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Badge
            variant="outline"
            className={data?.hasOpenaiApiKey ? "border-emerald-300 bg-emerald-50 text-emerald-800" : ""}
          >
            {data?.hasOpenaiApiKey ? "Custom API key configured" : "Using environment default"}
          </Badge>
          <div className="relative space-y-2">
            <Label>API key</Label>
            <div className="relative">
              <Input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={data?.hasOpenaiApiKey ? "Enter new key to replace…" : "sk-…"}
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>OCR base URL</Label>
              <Input
                value={form.openaiOcrBaseUrl}
                placeholder="https://api.openai.com/v1"
                onChange={(e) => setForm({ ...form, openaiOcrBaseUrl: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>OCR model</Label>
              <Input
                value={form.openaiOcrModel}
                placeholder="gpt-4o-mini"
                onChange={(e) => setForm({ ...form, openaiOcrModel: e.target.value })}
              />
            </div>
          </div>
          {data?.hasOpenaiApiKey && (
            <Button type="button" variant="outline" size="sm" onClick={clearApiKey}>
              Remove saved API key
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="sticky bottom-4 flex justify-end">
        <Button onClick={save} disabled={saving} size="lg" className="shadow-lg">
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          Save settings
        </Button>
      </div>
    </div>
  );
}

function CategoryColorPicker({
  value,
  onChange,
}: {
  value: CategoryColorId;
  onChange: (id: CategoryColorId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {EXPENSE_CATEGORY_COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onChange(c.id)}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-all ${
            value === c.id
              ? "border-foreground/30 shadow-sm scale-[1.02]"
              : "border-transparent hover:bg-background/80"
          }`}
          style={
            value === c.id
              ? { backgroundColor: c.bg, color: c.text, borderColor: c.border }
              : undefined
          }
        >
          <span className="h-4 w-4 rounded-full shrink-0 ring-1 ring-black/10" style={{ backgroundColor: c.dot }} />
          {c.label}
          {value === c.id && <Check className="h-3.5 w-3.5 ml-0.5" />}
        </button>
      ))}
    </div>
  );
}

function ExpenseCategoriesSection() {
  const { toast } = useToast();
  const [rows, setRows] = useState<ExpenseCategory[]>([]);
  const [expenseCounts, setExpenseCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<CategoryColorId>("slate");
  const [editTarget, setEditTarget] = useState<ExpenseCategory | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<CategoryColorId>("slate");
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [categories, expenses] = await Promise.all([
        apiFetch<ExpenseCategory[]>("/expense-categories"),
        apiFetch<Expense[]>("/expenses"),
      ]);
      setRows(categories);
      const counts: Record<number, number> = {};
      for (const e of expenses) {
        counts[e.categoryId] = (counts[e.categoryId] ?? 0) + 1;
      }
      setExpenseCounts(counts);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openEdit(category: ExpenseCategory) {
    setEditTarget(category);
    setEditName(category.name);
    setEditColor((category.color as CategoryColorId) ?? "slate");
  }

  async function add() {
    if (!name.trim()) {
      toast({ title: "Enter a category name", variant: "destructive" });
      return;
    }
    setAdding(true);
    try {
      await apiFetch("/expense-categories", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), color }),
      });
      setName("");
      setColor("slate");
      load();
      toast({ title: "Category added" });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setAdding(false);
    }
  }

  async function saveEdit() {
    if (!editTarget || !editName.trim()) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/expense-categories/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName.trim(), color: editColor }),
      });
      setEditTarget(null);
      load();
      toast({ title: "Category updated" });
    } catch (err) {
      toast({ title: "Update failed", description: err instanceof ApiError ? err.message : "", variant: "destructive" });
    } finally {
      setSavingEdit(false);
    }
  }

  async function remove(id: number) {
    const count = expenseCounts[id] ?? 0;
    if (count > 0) {
      toast({
        title: "Cannot delete",
        description: `This category has ${count} expense${count !== 1 ? "s" : ""} attached.`,
        variant: "destructive",
      });
      return;
    }
    if (!confirm("Delete this category?")) return;
    try {
      await apiFetch(`/expense-categories/${id}`, { method: "DELETE" });
      load();
      toast({ title: "Category deleted" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "Category may have expenses attached.",
        variant: "destructive",
      });
    }
  }

  const selectedColor = getCategoryColor(color);
  const editPreviewColor = getCategoryColor(editColor);

  return (
    <>
      <Card className="border-card-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Tag className="h-4 w-4 text-primary" /> Expense categories
          </CardTitle>
          <CardDescription>
            Color-coded labels for expense tracking. Categories with expenses cannot be deleted.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-xl border border-card-border bg-muted/20 p-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="catName">New category</Label>
              <Input
                id="catName"
                placeholder="e.g. Office supplies, Travel, Utilities"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()}
              />
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <CategoryColorPicker value={color} onChange={setColor} />
            </div>

            <div className="flex items-center gap-3 pt-1 flex-wrap">
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium"
                style={{
                  backgroundColor: selectedColor.bg,
                  color: selectedColor.text,
                  borderColor: selectedColor.border,
                }}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: selectedColor.dot }} />
                Preview: {name.trim() || "Category name"}
              </div>
              <Button onClick={add} disabled={adding || !name.trim()} className="ml-auto">
                {adding ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
                Add category
              </Button>
            </div>
          </div>

          <Separator />

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              <Tag className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No categories yet. Add one above to get started.
            </div>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {rows.map((c) => {
                const def = getCategoryColor(c.color);
                const attached = expenseCounts[c.id] ?? 0;
                return (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border px-4 py-3 transition-colors hover:shadow-sm"
                    style={{ backgroundColor: def.bg, borderColor: def.border }}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-2.5 font-medium" style={{ color: def.text }}>
                        <span
                          className="h-3.5 w-3.5 rounded-full shrink-0 ring-1 ring-black/10"
                          style={categoryDotStyle(c.color)}
                        />
                        <span className="truncate">{c.name}</span>
                      </span>
                      {attached > 0 && (
                        <p className="text-[11px] mt-1 opacity-70" style={{ color: def.text }}>
                          {attached} expense{attached !== 1 ? "s" : ""} attached
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 ml-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-current/60 hover:text-foreground hover:bg-black/5"
                        onClick={() => openEdit(c)}
                        title="Edit category"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={attached > 0}
                        className="h-8 w-8 p-0 text-current/60 hover:text-destructive hover:bg-destructive/10 disabled:opacity-30"
                        onClick={() => remove(c.id)}
                        title={
                          attached > 0
                            ? `Cannot delete — ${attached} expense${attached !== 1 ? "s" : ""} attached`
                            : "Delete category"
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="editCatName">Name</Label>
              <Input
                id="editCatName"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveEdit()}
              />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <CategoryColorPicker value={editColor} onChange={setEditColor} />
            </div>
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium"
              style={{
                backgroundColor: editPreviewColor.bg,
                color: editPreviewColor.text,
                borderColor: editPreviewColor.border,
              }}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: editPreviewColor.dot }} />
              Preview: {editName.trim() || "Category name"}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={savingEdit || !editName.trim()}>
              {savingEdit ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
