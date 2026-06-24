import { Router, type IRouter, type Response } from "express";
import { eq, desc, and } from "drizzle-orm";
import { z } from "zod";
import { db, loaTable, passportsTable, companiesTable } from "@leo/db";
import { requireRole } from "../middleware/require-auth.js";

const router: IRouter = Router();
export const loaPublicRouter: IRouter = Router();

const CreateLoaBody = z.object({
  companyId: z.number().int().optional(),
  passportId: z.number().int().optional(),
  companyName: z.string().nullable().optional(),
  companyAddress: z.string().nullable().optional(),
  companyEmail: z.string().nullable().optional(),
  companyPhone: z.string().nullable().optional(),
  companyCountry: z.string().nullable().optional(),
  companyRegistrationNumber: z.string().nullable().optional(),
  candidateName: z.string().nullable().optional(),
  candidateAddress: z.string().nullable().optional(),
  candidateNationality: z.string().nullable().optional(),
  candidateDateOfBirth: z.string().nullable().optional(),
  candidatePassportNumber: z.string().nullable().optional(),
  candidateEmergencyContact: z.string().nullable().optional(),
  jobTitle: z.string().nullable().optional(),
  workType: z.string().nullable().optional(),
  basicSalary: z.string().nullable().optional(),
  salaryPaymentDate: z.string().nullable().optional(),
  workSite: z.string().nullable().optional(),
  dateOfCommence: z.string().nullable().optional(),
  jobDescription: z.string().nullable().optional(),
  workingHours: z.string().nullable().optional(),
  workStatus: z.string().nullable().optional(),
  contractDuration: z.string().nullable().optional(),
  signatoryName: z.string().nullable().optional(),
  signatoryDesignation: z.string().nullable().optional(),
  signatureDate: z.string().nullable().optional(),
});

const UpdateLoaBody = CreateLoaBody.partial();

function loaAccessDenied(res: Response): void {
  res.status(403).json({ error: "Access denied" });
}

// Public read for print page (no auth).
loaPublicRouter.get("/loa/public/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  if (!id || Number.isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [loa] = await db.select().from(loaTable).where(eq(loaTable.id, id));
  if (!loa) {
    res.status(404).json({ error: "LOA not found" });
    return;
  }

  let letterheadImage: string | null = null;
  let signatureImage: string | null = null;
  if (loa.companyId != null) {
    const [company] = await db
      .select({
        letterheadImage: companiesTable.letterheadImage,
        signatureImage: companiesTable.signatureImage,
        signatoryName: companiesTable.signatoryName,
        signatoryDesignation: companiesTable.signatoryDesignation,
      })
      .from(companiesTable)
      .where(eq(companiesTable.id, loa.companyId));
    if (company) {
      letterheadImage = company.letterheadImage;
      signatureImage = company.signatureImage;
    }
  }

  res.json({
    ...loa,
    letterheadImage,
    signatureImage,
  });
});

router.get("/loa", async (req, res): Promise<void> => {
  const rawPassportId = req.query.passportId;
  const passportId = rawPassportId ? parseInt(String(rawPassportId), 10) : null;
  const loaRole = req.session?.role;
  const linkedEntityId = req.session?.linkedEntityId;

  const conditions = [];
  if (passportId && !Number.isNaN(passportId)) {
    conditions.push(eq(loaTable.passportId, passportId));
  }

  if (loaRole === "superuser" || loaRole === "admin") {
    // unrestricted
  } else if (loaRole === "company") {
    const eid = Number(linkedEntityId);
    if (!linkedEntityId || Number.isNaN(eid)) {
      res.status(403).json({ error: "Access denied — no linked company on session" });
      return;
    }
    conditions.push(eq(loaTable.companyId, eid));
  } else {
    loaAccessDenied(res);
    return;
  }

  const where = conditions.length ? and(...conditions) : undefined;
  const entries = await db
    .select()
    .from(loaTable)
    .where(where)
    .orderBy(desc(loaTable.createdAt));
  res.json(entries);
});

router.post("/loa", requireRole("superuser", "admin", "company"), async (req, res): Promise<void> => {
  const parsed = CreateLoaBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const actorRole = req.session?.role ?? "";
  const actorLinkedId = req.session?.linkedEntityId;
  if (actorRole === "company") {
    const eid = Number(actorLinkedId);
    if (!actorLinkedId || Number.isNaN(eid)) {
      res.status(403).json({ error: "Access denied — no linked company on session" });
      return;
    }
    if (parsed.data.companyId !== eid) {
      res.status(403).json({ error: "Access denied — you may only create LOAs for your own company" });
      return;
    }
  }

  const [loa] = await db.insert(loaTable).values(parsed.data).returning();

  if (parsed.data.passportId) {
    await db
      .update(passportsTable)
      .set({ submitted: true })
      .where(eq(passportsTable.id, parsed.data.passportId));
  }

  res.status(201).json(loa);
});

router.get("/loa/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  if (!id || Number.isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [loa] = await db.select().from(loaTable).where(eq(loaTable.id, id));
  if (!loa) {
    res.status(404).json({ error: "LOA not found" });
    return;
  }

  const detailRole = req.session?.role;
  const detailLinkedId = req.session?.linkedEntityId;
  if (detailRole === "superuser" || detailRole === "admin") {
    // ok
  } else if (detailRole === "company") {
    const eid = Number(detailLinkedId);
    if (!detailLinkedId || Number.isNaN(eid) || loa.companyId !== eid) {
      loaAccessDenied(res);
      return;
    }
  } else {
    loaAccessDenied(res);
    return;
  }

  res.json(loa);
});

router.patch("/loa/:id", requireRole("superuser", "admin", "company"), async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  if (!id || Number.isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = UpdateLoaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const patchRole = req.session?.role ?? "";
  const patchLinkedId = req.session?.linkedEntityId;
  if (patchRole === "company") {
    const eid = Number(patchLinkedId);
    if (!patchLinkedId || Number.isNaN(eid)) {
      res.status(403).json({ error: "Access denied — no linked company on session" });
      return;
    }
    const [existing] = await db
      .select({ companyId: loaTable.companyId })
      .from(loaTable)
      .where(eq(loaTable.id, id));
    if (!existing || existing.companyId !== eid) {
      res.status(403).json({ error: "Access denied — LOA not linked to your company" });
      return;
    }
  }

  const [loa] = await db
    .update(loaTable)
    .set(body.data)
    .where(eq(loaTable.id, id))
    .returning();
  if (!loa) {
    res.status(404).json({ error: "LOA not found" });
    return;
  }
  res.json(loa);
});

router.delete("/loa/:id", requireRole("superuser", "admin", "company"), async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  if (!id || Number.isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const delRole = req.session?.role ?? "";
  const delLinkedId = req.session?.linkedEntityId;
  if (delRole === "company") {
    const eid = Number(delLinkedId);
    if (!delLinkedId || Number.isNaN(eid)) {
      res.status(403).json({ error: "Access denied — no linked company on session" });
      return;
    }
    const [existing] = await db
      .select({ companyId: loaTable.companyId })
      .from(loaTable)
      .where(eq(loaTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "LOA not found" });
      return;
    }
    if (existing.companyId !== eid) {
      res.status(403).json({ error: "Access denied — LOA not linked to your company" });
      return;
    }
  }

  const [loa] = await db.delete(loaTable).where(eq(loaTable.id, id)).returning();
  if (!loa) {
    res.status(404).json({ error: "LOA not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
