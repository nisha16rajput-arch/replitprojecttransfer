import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { scanSessionsTable } from "./sessions";

export const defectEntriesTable = pgTable("defect_entries", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => scanSessionsTable.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  description: text("description"),
  quantity: integer("quantity").notNull().default(1),
  defectType: text("defect_type").notNull().default("Assembly"),
  location: text("location"),
  severity: integer("severity").notNull().default(5),
  severityCategory: text("severity_category").notNull().default("V2"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertDefectEntrySchema = createInsertSchema(defectEntriesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertDefectEntry = z.infer<typeof insertDefectEntrySchema>;
export type DefectEntry = typeof defectEntriesTable.$inferSelect;
