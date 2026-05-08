import { Router, type IRouter } from "express";
import { db, defectLibraryTable } from "@workspace/db";
import { eq, and, ilike } from "drizzle-orm";

const router: IRouter = Router();

router.get("/defect-library", async (req, res): Promise<void> => {
  const { category, defectType, q } = req.query;

  const conditions = [];
  if (category) conditions.push(eq(defectLibraryTable.category, String(category)));
  if (defectType) conditions.push(eq(defectLibraryTable.defectType, String(defectType)));
  if (q) conditions.push(ilike(defectLibraryTable.description, `%${q}%`));

  const rows = await db
    .select()
    .from(defectLibraryTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(defectLibraryTable.createdAt)
    .limit(50);

  res.json(rows);
});

export default router;
