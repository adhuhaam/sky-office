import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, ExternalLink, Loader2, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiFetch, type Passport, ApiError } from "@/lib/api";
import { formatXpatDate, useXpatWorkPermit } from "@/lib/xpat";
import {
  WpStatusBadge,
  XpatInfoPanel,
  XpatLoadingSkeleton,
  XpatPhoto,
} from "@/components/xpat-panel";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm font-medium mt-0.5">{value || "—"}</p>
    </div>
  );
}

export function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [passport, setPassport] = useState<Passport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const wp = passport?.workPermitNumber ?? null;
  const pp = passport?.passportNumber ?? null;
  const hasXpat = !!(wp && pp);
  const { data: xpat, loading: xpatLoading, error: xpatError } = useXpatWorkPermit(wp, pp);

  useEffect(() => {
    if (Number.isNaN(id)) {
      setError("Invalid ID");
      setLoading(false);
      return;
    }
    apiFetch<Passport>(`/passports/${id}`)
      .then(setPassport)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Not found"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !passport) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <p className="text-destructive mb-4">{error || "Not found"}</p>
        <Button asChild variant="outline">
          <Link href="/master-list">Back to master list</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/master-list">
            <ArrowLeft className="h-4 w-4 mr-1" /> Master list
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-4">
        {hasXpat && !xpatLoading ? (
          <XpatPhoto xpat={xpat} name={passport.fullName} size="lg" />
        ) : (
          <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center">
            <User className="h-7 w-7 text-primary" />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase">{passport.fullName ?? "Unknown"}</h1>
          <p className="text-sm text-muted-foreground font-mono">{passport.passportNumber ?? "—"}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {xpat && <WpStatusBadge xpat={xpat} />}
            {xpat?.workPermitExpiry && (
              <span className="text-xs text-muted-foreground">
                WP exp: {formatXpatDate(xpat.workPermitExpiry)}
              </span>
            )}
            {xpat?.verifyUrl && (
              <a
                href={xpat.verifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Verify on eGov
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Passport & record</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
          <Field label="Date of birth" value={passport.dateOfBirth} />
          <Field label="Date of issue" value={passport.dateOfIssue} />
          <Field label="Date of expiry" value={passport.dateOfExpiry} />
          <Field label="Nationality" value={passport.nationality} />
          <Field label="Status" value={passport.status} />
          <Field label="Work permit #" value={passport.workPermitNumber} />
          <Field label="Company" value={passport.companyName} />
          <Field label="Client" value={passport.clientName} />
          <Field label="Agent" value={passport.agent} />
          <Field label="Employee type" value={passport.employeeType} />
        </CardContent>
      </Card>

      {passport.address && (
        <Card>
          <CardContent className="p-6">
            <Field label="Address" value={passport.address} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Xpat / immigration</CardTitle>
        </CardHeader>
        <CardContent>
          {!hasXpat ? (
            <p className="text-sm text-muted-foreground">
              Add a work permit number to this record to load live Xpat data from the Maldives
              immigration portal.
            </p>
          ) : xpatLoading ? (
            <XpatLoadingSkeleton />
          ) : xpatError ? (
            <p className="text-sm text-destructive">{xpatError}</p>
          ) : xpat ? (
            <XpatInfoPanel
              xpat={xpat}
              workPermitNumber={wp!}
              passportNumber={pp!}
            />
          ) : (
            <p className="text-sm text-muted-foreground">No Xpat data returned for this permit.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
