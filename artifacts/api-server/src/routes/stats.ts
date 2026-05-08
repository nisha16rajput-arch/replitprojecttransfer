import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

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
      COALESCE(AVG(s.defect_count), 0) AS "avgDefectsPerSession"
    FROM scan_sessions s
  `);
  const totals = totalsResult.rows[0] as any;

  const totalSessions = Number(totals.totalSessions ?? 0);
  const todaySessions = Number(totals.todaySessions ?? 0);
  const totalDefects = Number(totals.totalDefects ?? 0);
  const todayDefects = Number(totals.todayDefects ?? 0);

  const rph = totalSessions > 0 ? Math.round((totalDefects / totalSessions) * 100 * 10) / 10 : 0;
  const todayRph = todaySessions > 0 ? Math.round((todayDefects / todaySessions) * 100 * 10) / 10 : 0;

  const typeResult = await db.execute(sql`
    SELECT defect_type, COUNT(*)::int AS count
    FROM defect_entries
    GROUP BY defect_type
  `);
  const typeCounts: Record<string, number> = {};
  for (const row of typeResult.rows as any[]) {
    typeCounts[row.defect_type] = Number(row.count);
  }
  const assemblyCount = typeCounts["Assembly"] ?? 0;
  const paintCount = typeCounts["Paint"] ?? 0;
  const assemblyRph = totalSessions > 0 ? Math.round((assemblyCount / totalSessions) * 100 * 10) / 10 : 0;
  const paintRph = totalSessions > 0 ? Math.round((paintCount / totalSessions) * 100 * 10) / 10 : 0;

  res.json({
    totalSessions,
    todaySessions,
    totalDefects,
    todayDefects,
    totalPhotos: Number(totals.totalPhotos ?? 0),
    avgDefectsPerSession: parseFloat(String(totals.avgDefectsPerSession ?? 0)),
    rph,
    todayRph,
    assemblyRph,
    paintRph,
  });
});

router.get("/stats/categories", async (_req, res): Promise<void> => {
  const sessionCountResult = await db.execute(sql`SELECT COUNT(*)::int AS total FROM scan_sessions`);
  const totalSessions = Number((sessionCountResult.rows[0] as any)?.total ?? 0);

  const results = await db.execute(sql`
    SELECT
      d.category,
      COUNT(*)::int AS count
    FROM defect_entries d
    GROUP BY d.category
    ORDER BY count DESC
  `);

  const totalDefects = results.rows.reduce((sum: number, row: any) => sum + Number(row.count), 0);

  const stats = results.rows.map((row: any) => {
    const count = Number(row.count);
    return {
      category: row.category,
      count,
      percentage: totalDefects > 0 ? Math.round((count / totalDefects) * 100 * 10) / 10 : 0,
      rph: totalSessions > 0 ? Math.round((count / totalSessions) * 100 * 10) / 10 : 0,
    };
  });

  res.json(stats);
});

router.get("/stats/daily", async (_req, res): Promise<void> => {
  const results = await db.execute(sql`
    SELECT
      DATE(s.scanned_at)::text AS date,
      COUNT(DISTINCT s.id)::int AS sessions,
      COALESCE(SUM(s.defect_count), 0)::int AS defects,
      CASE
        WHEN COUNT(DISTINCT s.id) > 0
        THEN ROUND(COALESCE(SUM(s.defect_count), 0) * 100.0 / COUNT(DISTINCT s.id), 1)
        ELSE 0
      END AS rph
    FROM scan_sessions s
    WHERE s.scanned_at >= NOW() - INTERVAL '30 days'
    GROUP BY DATE(s.scanned_at)
    ORDER BY date ASC
  `);

  const stats = results.rows.map((row: any) => ({
    date: row.date,
    sessions: Number(row.sessions),
    defects: Number(row.defects),
    rph: parseFloat(String(row.rph ?? 0)),
  }));

  res.json(stats);
});

export default router;
