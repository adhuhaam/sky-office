import { Router, type IRouter, type Request, type Response } from "express";
import { eq, asc } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  rolePermissionsTable,
  PERMISSION_MODULES,
  ROLES,
} from "@leo/db";

const router: IRouter = Router();

router.get("/admin/permissions", async (_req, res) => {
  const rows = await db
    .select()
    .from(rolePermissionsTable)
    .orderBy(asc(rolePermissionsTable.role), asc(rolePermissionsTable.module));
  res.json(rows);
});

const PermissionUpdate = z.object({
  role: z.enum(ROLES),
  module: z.enum(PERMISSION_MODULES),
  canView: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
});

const PatchPermissionsBody = z.object({
  permissions: z.array(PermissionUpdate).min(1),
});

router.patch("/admin/permissions", async (req: Request, res: Response): Promise<void> => {
  const parsed = PatchPermissionsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  for (const perm of parsed.data.permissions) {
    await db
      .insert(rolePermissionsTable)
      .values({
        role: perm.role,
        module: perm.module,
        canView: perm.canView,
        canEdit: perm.canEdit,
        canDelete: perm.canDelete,
      })
      .onConflictDoUpdate({
        target: [rolePermissionsTable.role, rolePermissionsTable.module],
        set: {
          canView: perm.canView,
          canEdit: perm.canEdit,
          canDelete: perm.canDelete,
        },
      });
  }

  const rows = await db
    .select()
    .from(rolePermissionsTable)
    .orderBy(asc(rolePermissionsTable.role), asc(rolePermissionsTable.module));

  res.json(rows);
});

export default router;
