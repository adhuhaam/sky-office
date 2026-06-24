import { Router, type IRouter } from "express";
import { eq, and, asc, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, salaryRecordsTable, passportsTable } from "@leo/db";
import { requireRole } from "../middleware/require-auth.js";
import { normalizeMoney, computeNetSalary } from "../lib/money.js";

const router: IRouter = Router();

const SalaryBody = z.object({
  employeeName: z.string().min(1),
  passportId: z.number().int().nullable().optional(),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  basicSalary: z.string().optional(),
  foodAllowance: z.string().optional(),
  transportAllowance: z.string().optional(),
  otherAllowances: z.string().optional(),
  deductions: z.string().optional(),
  otherExpenses: z.string().optional(),
  clientSalary: z.string().optional(),
  invoiceId: z.number().int().nullable().optional(),
  daysWorked: z.number().int().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(["draft", "confirmed"]).optional(),
});

function shape(
  r: typeof salaryRecordsTable.$inferSelect & {
    passportNumber?: string | null;
    employeeType?: string | null;
  },
) {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

router.get("/salary-records", async (req, res): Promise<void> => {
  const role = req.session?.role ?? "";
  if (role !== "superuser" && role !== "admin") {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const month = req.query["month"] ? Number(req.query["month"]) : undefined;
  const year = req.query["year"] ? Number(req.query["year"]) : undefined;
  const status = typeof req.query["status"] === "string" ? req.query["status"] : undefined;

  const conds: SQL[] = [];
  if (month) conds.push(eq(salaryRecordsTable.month, month));
  if (year) conds.push(eq(salaryRecordsTable.year, year));
  if (status) conds.push(eq(salaryRecordsTable.status, status));

  const rows = await db
    .select({
      id: salaryRecordsTable.id,
      employeeName: salaryRecordsTable.employeeName,
      passportId: salaryRecordsTable.passportId,
      month: salaryRecordsTable.month,
      year: salaryRecordsTable.year,
      basicSalary: salaryRecordsTable.basicSalary,
      foodAllowance: salaryRecordsTable.foodAllowance,
      transportAllowance: salaryRecordsTable.transportAllowance,
      otherAllowances: salaryRecordsTable.otherAllowances,
      deductions: salaryRecordsTable.deductions,
      otherExpenses: salaryRecordsTable.otherExpenses,
      netSalary: salaryRecordsTable.netSalary,
      clientSalary: salaryRecordsTable.clientSalary,
      invoiceId: salaryRecordsTable.invoiceId,
      daysWorked: salaryRecordsTable.daysWorked,
      notes: salaryRecordsTable.notes,
      status: salaryRecordsTable.status,
      createdAt: salaryRecordsTable.createdAt,
      updatedAt: salaryRecordsTable.updatedAt,
      passportNumber: passportsTable.passportNumber,
      employeeType: passportsTable.employeeType,
    })
    .from(salaryRecordsTable)
    .leftJoin(passportsTable, eq(salaryRecordsTable.passportId, passportsTable.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(salaryRecordsTable.year), asc(salaryRecordsTable.month));

  res.json(rows.map(shape));
});

router.post("/salary-records", requireRole("superuser", "admin"), async (req, res): Promise<void> => {
  const parsed = SalaryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const moneyFields = {
    basicSalary: normalizeMoney(parsed.data.basicSalary ?? "0") ?? "0.00",
    foodAllowance: normalizeMoney(parsed.data.foodAllowance ?? "0") ?? "0.00",
    transportAllowance: normalizeMoney(parsed.data.transportAllowance ?? "0") ?? "0.00",
    otherAllowances: normalizeMoney(parsed.data.otherAllowances ?? "0") ?? "0.00",
    deductions: normalizeMoney(parsed.data.deductions ?? "0") ?? "0.00",
    otherExpenses: normalizeMoney(parsed.data.otherExpenses ?? "0") ?? "0.00",
    clientSalary: normalizeMoney(parsed.data.clientSalary ?? "0") ?? "0.00",
  };
  const netSalary = computeNetSalary(moneyFields);

  try {
    const [row] = await db
      .insert(salaryRecordsTable)
      .values({
        employeeName: parsed.data.employeeName.trim(),
        passportId: parsed.data.passportId ?? null,
        month: parsed.data.month,
        year: parsed.data.year,
        ...moneyFields,
        netSalary,
        invoiceId: parsed.data.invoiceId ?? null,
        daysWorked: parsed.data.daysWorked ?? 0,
        notes: parsed.data.notes ?? null,
        status: parsed.data.status ?? "draft",
      })
      .returning();
    res.status(201).json(shape(row!));
  } catch {
    res.status(409).json({ error: "Salary record already exists for this employee/month/year" });
  }
});

router.patch("/salary-records/:id", requireRole("superuser", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  const parsed = SalaryBody.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(salaryRecordsTable)
    .where(eq(salaryRecordsTable.id, id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.employeeName) patch["employeeName"] = parsed.data.employeeName.trim();
  if (parsed.data.passportId !== undefined) patch["passportId"] = parsed.data.passportId;
  if (parsed.data.month !== undefined) patch["month"] = parsed.data.month;
  if (parsed.data.year !== undefined) patch["year"] = parsed.data.year;
  if (parsed.data.invoiceId !== undefined) patch["invoiceId"] = parsed.data.invoiceId;
  if (parsed.data.daysWorked !== undefined) patch["daysWorked"] = parsed.data.daysWorked;
  if (parsed.data.notes !== undefined) patch["notes"] = parsed.data.notes;
  if (parsed.data.status !== undefined) patch["status"] = parsed.data.status;

  for (const field of [
    "basicSalary",
    "foodAllowance",
    "transportAllowance",
    "otherAllowances",
    "deductions",
    "otherExpenses",
    "clientSalary",
  ] as const) {
    if (parsed.data[field] !== undefined) {
      patch[field] = normalizeMoney(parsed.data[field] ?? "0") ?? "0.00";
    }
  }

  const merged = { ...existing, ...patch };
  patch["netSalary"] = computeNetSalary(merged as typeof existing);

  const [row] = await db
    .update(salaryRecordsTable)
    .set(patch)
    .where(eq(salaryRecordsTable.id, id))
    .returning();
  res.json(shape(row!));
});

router.delete("/salary-records/:id", requireRole("superuser", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  const deleted = await db
    .delete(salaryRecordsTable)
    .where(eq(salaryRecordsTable.id, id))
    .returning({ id: salaryRecordsTable.id });
  if (deleted.length === 0) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
