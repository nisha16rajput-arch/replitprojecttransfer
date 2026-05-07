import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { scanSessionsTable } from "./sessions";
import { defectEntriesTable } from "./defectEntries";

export const defectPhotosTable = pgTable("defect_photos", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => scanSessionsTable.id, { onDelete: "cascade" }),
  defectEntryId: integer("defect_entry_id").references(() => defectEntriesTable.id, { onDelete: "set null" }),
  objectPath: text("object_path").notNull(),
  caption: text("caption"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDefectPhotoSchema = createInsertSchema(defectPhotosTable).omit({
  id: true,
  createdAt: true,
});
export type InsertDefectPhoto = z.infer<typeof insertDefectPhotoSchema>;
export type DefectPhoto = typeof defectPhotosTable.$inferSelect;
