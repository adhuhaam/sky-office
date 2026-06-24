import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";

export const passwordsTable = pgTable("passwords", {
  id: serial("id").primaryKey(),
  website: text("website").notNull(),
  owner: text("owner").notNull(),
  username: text("username").notNull(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type PasswordRecord = typeof passwordsTable.$inferSelect;
export type InsertPassword = typeof passwordsTable.$inferInsert;
