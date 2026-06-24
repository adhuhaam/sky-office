import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  UploadCloud,
  File as FileIcon,
  Loader2,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  ArrowRight,
  Building2,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, apiUpload, type Company, type Passport, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type Step = "upload" | "assign" | "done";

export function UploadPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("upload");
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [passportId, setPassportId] = useState<number | null>(null);
  const [passport, setPassport] = useState<Passport | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");

  const loadCompanies = useCallback(async () => {
    try {
      setCompanies(await apiFetch<Company[]>("/companies"));
    } catch {
      // optional
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  useEffect(() => {
    if (!passportId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const p = await apiFetch<Passport>(`/passports/${passportId}`);
        if (cancelled) return;
        setPassport(p);
        if (p.status === "processing") {
          setTimeout(poll, 2000);
        } else if (p.status === "completed") {
          setStep("assign");
        }
      } catch {
        if (!cancelled) {
          toast({
            title: "Extraction failed",
            description: "The passport record was removed or OCR failed.",
            variant: "destructive",
          });
          reset();
        }
      }
    };
    poll();
    return () => {
      cancelled = true;
    };
  }, [passportId, toast]);

  function reset() {
    setFile(null);
    setPassportId(null);
    setPassport(null);
    setCompanyId("");
    setStep("upload");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleFile(selected: File) {
    const valid = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!valid.includes(selected.type)) {
      toast({
        title: "Invalid file type",
        description: "Use JPEG, PNG, WEBP, or PDF.",
        variant: "destructive",
      });
      return;
    }
    setFile(selected);
    setPassportId(null);
    setPassport(null);
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (user?.role === "company" && user.linkedEntityId) {
        fd.append("companyId", user.linkedEntityId);
      }
      const created = await apiUpload<Passport>("/passports/upload", fd);
      setPassportId(created.id);
      setPassport(created);
      toast({ title: "Upload started", description: "Extracting passport fields…" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof ApiError ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!passportId || !companyId) {
      toast({ title: "Select a company", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/passports/${passportId}`, {
        method: "PATCH",
        body: JSON.stringify({ companyId: Number(companyId), submitted: true }),
      });
      toast({ title: "Candidate saved" });
      setStep("done");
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

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        icon={UploadCloud}
        title="Passport Upload"
        description="Upload a passport image or PDF — fields are extracted automatically, then assign a company."
      />

      {step === "upload" && (
        <Card className="border-card-border shadow-sm">
          <CardContent className="p-6 md:p-8">
            {!passportId ? (
              <>
                <div
                  className={`rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                    dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                  }`}
                  onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".jpg,.jpeg,.png,.pdf,.webp"
                    onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                  />
                  <div className="mx-auto h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <UploadCloud className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Drop passport here</h3>
                  <p className="text-sm text-muted-foreground mt-1">JPEG, PNG, WEBP, PDF · max 20MB</p>
                  <Button className="mt-4" variant="outline" onClick={() => fileInputRef.current?.click()}>
                    Browse files
                  </Button>
                </div>

                {file && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4 border rounded-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileIcon className="h-5 w-5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={reset}>Cancel</Button>
                      <Button size="sm" onClick={handleUpload} disabled={uploading}>
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Sparkles className="h-4 w-4 mr-1" /> Extract</>}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4 text-center py-8">
                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
                <p className="font-medium">Extracting passport data…</p>
                <p className="text-sm text-muted-foreground">This usually takes a few seconds.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {step === "assign" && passport && (
        <div className="space-y-6">
          <Card className="border-emerald-200/60 bg-emerald-50/50 dark:bg-emerald-950/20">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-semibold">Extraction complete</p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {passport.fullName ?? "—"} · {passport.passportNumber ?? "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">DOB</span><p className="font-medium">{passport.dateOfBirth ?? "—"}</p></div>
                <div><span className="text-muted-foreground">Expiry</span><p className="font-medium">{passport.dateOfExpiry ?? "—"}</p></div>
                <div><span className="text-muted-foreground">Nationality</span><p className="font-medium capitalize">{passport.nationality ?? "—"}</p></div>
                <div><span className="text-muted-foreground">Issue date</span><p className="font-medium">{passport.dateOfIssue ?? "—"}</p></div>
              </div>

              <div className="pt-4 border-t space-y-2">
                <Label className="flex items-center gap-2"><Building2 className="h-4 w-4" /> Company *</Label>
                <Select value={companyId} onValueChange={setCompanyId}>
                  <SelectTrigger><SelectValue placeholder="Select company…" /></SelectTrigger>
                  <SelectContent>
                    {companies.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2 pt-2">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <><ArrowRight className="h-4 w-4 mr-1" /> Save to master list</>}
                </Button>
                <Button variant="ghost" onClick={reset}>Start over</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {step === "done" && (
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <h3 className="text-xl font-semibold">Candidate added</h3>
            <p className="text-muted-foreground text-sm">The passport record is now in the master list.</p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Button asChild><Link href="/master-list"><Users className="h-4 w-4 mr-1" /> Master list</Link></Button>
              <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4 mr-1" /> Upload another</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
