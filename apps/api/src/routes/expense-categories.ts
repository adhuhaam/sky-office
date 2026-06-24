import { Router, type IRouter } from "express";
import { eq, asc, count } from "drizzle-orm";
import { z } from "zod";
import { db, expenseCategoriesTable, expensesTable } from "@leo/db";
import { requireRole } from "../middleware/require-auth.js";

const router: IRouter = Router();

const CategoryBody = z.object({
  name: z.string().min(1),
  color: z.string().nullable().optional(),
});

router.get("/expense-categories", async (_req, res) => {
  const rows = await db
    .select()
    .from(expenseCategoriesTable)
    .orderBy(asc(expenseCategoriesTable.name));
  res.json(rows);
});

router.post("/expense-categories", requireRole("superuser", "admin"), async (req, res): Promise<void> => {
  const parsed = CategoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [row] = await db
    .insert(expenseCategoriesTable)
    .values({ name: parsed.data.name.trim(), color: parsed.data.color ?? null })
    .returning();
  res.status(201).json(row);
});

router.patch("/expense-categories/:id", requireRole("superuser", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  const parsed = CategoryBody.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const patch = { ...parsed.data };
  if (patch.name) patch.name = patch.name.trim();
  const [row] = await db
    .update(expenseCategoriesTable)
    .set(patch)
    .where(eq(expenseCategoriesTable.id, id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(row);
});

router.delete("/expense-categories/:id", requireRole("superuser", "admin"), async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  const [used] = await db
    .select({ count: count() })
    .from(expensesTable)
    .where(eq(expensesTable.categoryId, id));
  if ((used?.count ?? 0) > 0) {
    res.status(409).json({ error: "Category has expenses and cannot be deleted" });
    return;
  }
  const deleted = await db
    .delete(expenseCategoriesTable)
    .where(eq(expenseCategoriesTable.id, id))
    .returning({ id: expenseCategoriesTable.id });
  if (deleted.length === 0) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
