import { eq, count, sql } from "drizzle-orm";
import {
  db,
  usersTable,
  rolePermissionsTable,
  expenseCategoriesTable,
  companiesTable,
  appSettingsTable,
  PERMISSION_MODULES,
  ROLES,
} from "@leo/db";
import { hashPassword } from "./crypto.js";

const DEFAULT_PERMISSIONS: Record<
  string,
  { canView: boolean; canEdit: boolean; canDelete: boolean }
> = {
  superuser: { canView: true, canEdit: true, canDelete: true },
  admin: { canView: true, canEdit: true, canDelete: true },
  client: { canView: true, canEdit: false, canDelete: false },
  company: { canView: true, canEdit: true, canDelete: false },
  employee: { canView: true, canEdit: false, canDelete: false },
  agent: { canView: true, canEdit: false, canDelete: false },
};

export async function bootstrap(): Promise<void> {
  await ensureSchemaExtensions();
  await seedAppSettings();
  await seedSuperuser();
  await seedRolePermissions();
  await seedExpenseCategories();
  await seedIssuerCompany();
}

async function ensureSchemaExtensions(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS loa_entries (
      id SERIAL PRIMARY KEY,
      company_id INTEGER,
      passport_id INTEGER,
      company_name TEXT,
      company_address TEXT,
      company_email TEXT,
      company_phone TEXT,
      company_country TEXT,
      company_registration_number TEXT,
      candidate_name TEXT,
      candidate_address TEXT,
      candidate_nationality TEXT,
      candidate_date_of_birth TEXT,
      candidate_passport_number TEXT,
      candidate_emergency_contact TEXT,
      job_title TEXT,
      work_type TEXT,
      basic_salary TEXT,
      salary_payment_date TEXT,
      work_site TEXT,
      date_of_commence TEXT,
      job_description TEXT,
      working_hours TEXT,
      work_status TEXT,
      contract_duration TEXT,
      signatory_name TEXT,
      signatory_designation TEXT,
      signature_date TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS loa_options (
      id SERIAL PRIMARY KEY,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      value TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS loa_options_company_category_value_idx
      ON loa_options (company_id, category, value)
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS passwords (
      id SERIAL PRIMARY KEY,
      website TEXT NOT NULL,
      owner TEXT NOT NULL,
      username TEXT NOT NULL,
      password TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      due_date DATE,
      parent_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
      position INTEGER NOT NULL DEFAULT 0,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function seedAppSettings(): Promise<void> {
  await db.insert(appSettingsTable).values({ id: 1 }).onConflictDoNothing();
}

async function seedSuperuser(): Promise<void> {
  const email = process.env["SUPERUSER_EMAIL"];
  const password = process.env["SUPERUSER_PASSWORD"];
  if (!email || !password) {
    console.warn("SUPERUSER_EMAIL/PASSWORD not set; skipping superuser seed");
    return;
  }

  const [existing] = await db
    .select({ count: count() })
    .from(usersTable)
    .where(eq(usersTable.role, "superuser"));

  if ((existing?.count ?? 0) > 0) {
    return;
  }

  const normalEmail = email.toLowerCase().trim();
  const passwordHash = await hashPassword(password);

  await db.insert(usersTable).values({
    email: normalEmail,
    name: "Superuser",
    role: "superuser",
    isApproved: true,
    isBlocked: false,
    passwordHash,
  });

  console.log(`Seeded superuser: ${normalEmail}`);
}

async function seedRolePermissions(): Promise<void> {
  const [existing] = await db
    .select({ count: count() })
    .from(rolePermissionsTable);

  if ((existing?.count ?? 0) > 0) {
    return;
  }

  const rows = ROLES.flatMap((role) =>
    PERMISSION_MODULES.map((module) => {
      const defaults = DEFAULT_PERMISSIONS[role] ?? {
        canView: false,
        canEdit: false,
        canDelete: false,
      };
      return {
        role,
        module,
        canView: defaults.canView,
        canEdit: defaults.canEdit,
        canDelete: defaults.canDelete,
      };
    }),
  );

  await db.insert(rolePermissionsTable).values(rows);
  console.log("Seeded default role permissions");
}

const DEFAULT_CATEGORIES = [
  { name: "Office", color: "blue" },
  { name: "Travel", color: "amber" },
  { name: "Utilities", color: "teal" },
  { name: "Miscellaneous", color: "slate" },
];

async function seedExpenseCategories(): Promise<void> {
  const [existing] = await db.select({ count: count() }).from(expenseCategoriesTable);
  if ((existing?.count ?? 0) > 0) return;
  await db.insert(expenseCategoriesTable).values(DEFAULT_CATEGORIES);
  console.log("Seeded default expense categories");
}

async function seedIssuerCompany(): Promise<void> {
  const name = "LEO EMPLOYMENT SERVICES PVT LTD";
  const [existing] = await db
    .select({ id: companiesTable.id })
    .from(companiesTable)
    .where(eq(companiesTable.name, name))
    .limit(1);
  if (existing) return;
  await db.insert(companiesTable).values({
    name,
    registrationNumber: "C20542025",
  });
  console.log("Seeded default issuer company");
}
