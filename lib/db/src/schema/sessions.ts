import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const scanSessionsTable = pgTable("scan_sessions", {
  id: serial("id").primaryKey(),
  barcode: text("barcode").notNull(),
  location: text("location"),
  operatorName: text("operator_name"),
  notes: text("notes"),
  status: text("status").notNull().default("open"),
  defectCount: integer("defect_count").notNull().default(0),
  photoCount: integer("photo_count").notNull().default(0),
  scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertScanSessionSchema = createInsertSchema(scanSessionsTable).omit({
  id: true,
  defectCount: true,
  photoCount: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertScanSession = z.infer<typeof insertScanSessionSchema>;
export type ScanSession = typeof scanSessionsTable.$inferSelect;
