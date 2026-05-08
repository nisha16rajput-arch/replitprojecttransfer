import { pgTable, serial, integer, real, timestamp } from "drizzle-orm/pg-core";

export const historicalRphTable = pgTable("historical_rph", {
  id: serial("id").primaryKey(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  day: integer("day"),
  overallRph: real("overall_rph").notNull(),
  assemblyRph: real("assembly_rph").notNull(),
  paintRph: real("paint_rph").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

export type HistoricalRph = typeof historicalRphTable.$inferSelect;
