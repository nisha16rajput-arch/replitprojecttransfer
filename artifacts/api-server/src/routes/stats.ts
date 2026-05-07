import { Router, type IRouter } from "express";
import { db, scanSessionsTable, defectEntriesTable, defectPhotosTable } from "@workspace/db";
import { sql, eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stats", async (_req, res): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalsResult = await db.execute(sql`
    SELECT
      COUNT(DISTINCT s.id)::int AS "totalSessions",
      COUNT(DISTINCT CASE WHEN s.scanned_at >= ${today} THEN s.id END)::int AS "todaySessions",
      COALESCE(SUM(s.defect_count), 0)::int AS "totalDefects",
      COALESCE(SUM(CASE WHEN s.scanned_at >= ${today} THEN s.defect_count ELSE 0 END), 0)::int AS "todayDefects",
      COALESCE(SUM(s.photo_count), 0)::int AS "totalPhotos",
      COUNT(DISTINCT CASE WHEN s.status = 'open' THEN s.id END)::int AS "openSessions",
      COUNT(DISTINCT CASE WHEN s.status = 'closed' THEN s.id END)::int AS "closedSessions",
      COALESCE(AVG(s.defect_count), 0) AS "avgDefectsPerSession"
    FROM scan_sessions s
  `);
  const totals = totalsResult.rows[0] as any;

  res.json({
    totalSessions: totals.totalSessions ?? 0,
    todaySessions: totals.todaySessions ?? 0,
    totalDefects: totals.totalDefects ?? 0,
    todayDefects: totals.todayDefects ?? 0,
    totalPhotos: totals.totalPhotos ?? 0,
    openSessions: totals.openSessions ?? 0,
    closedSessions: totals.closedSessions ?? 0,
    avgDefectsPerSession: parseFloat(String(totals.avgDefectsPerSession ?? 0)),
  });
});

router.get("/stats/categories", async (_req, res): Promise<void> => {
  const results = await db.execute(sql`
    SELECT
      d.category,
      COUNT(*)::int AS count
    FROM defect_entries d
    GROUP BY d.category
    ORDER BY count DESC
  `);

  const total = results.rows.reduce((sum: number, row: any) => sum + Number(row.count), 0);

  const stats = results.rows.map((row: any) => ({
    category: row.category,
    count: Number(row.count),
    percentage: total > 0 ? Math.round((Number(row.count) / total) * 100 * 10) / 10 : 0,
  }));

  res.json(stats);
});

router.get("/stats/daily", async (_req, res): Promise<void> => {
  const results = await db.execute(sql`
    SELECT
      DATE(s.scanned_at)::text AS date,
      COUNT(DISTINCT s.id)::int AS sessions,
      COALESCE(SUM(s.defect_count), 0)::int AS defects
    FROM scan_sessions s
    WHERE s.scanned_at >= NOW() - INTERVAL '30 days'
    GROUP BY DATE(s.scanned_at)
    ORDER BY date ASC
  `);

  const stats = results.rows.map((row: any) => ({
    date: row.date,
    sessions: Number(row.sessions),
    defects: Number(row.defects),
  }));

  res.json(stats);
});

export default router;
