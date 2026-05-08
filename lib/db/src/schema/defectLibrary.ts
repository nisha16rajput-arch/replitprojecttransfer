import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";

export const defectLibraryTable = pgTable("defect_library", {
  id: serial("id").primaryKey(),
  description: text("description").notNull(),
  category: text("category"),
  defectType: text("defect_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DefectLibrary = typeof defectLibraryTable.$inferSelect;
