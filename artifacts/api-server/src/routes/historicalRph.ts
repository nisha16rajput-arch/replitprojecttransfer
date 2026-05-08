import { Router, type IRouter } from "express";
import multer from "multer";
import ExcelJS from "exceljs";
import { db, historicalRphTable, defectLibraryTable } from "@workspace/db";
import { and, eq, isNull } from "drizzle-orm";
import { requireAdmin } from "../middleware/requireAuth";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.get("/historical-rph", async (req, res): Promise<void> => {
  const { year, month, day } = req.query;

  const conditions = [];
  if (year) conditions.push(eq(historicalRphTable.year, Number(year)));
  if (month) conditions.push(eq(historicalRphTable.month, Number(month)));
  if (day) {
    conditions.push(eq(historicalRphTable.day, Number(day)));
  } else {
    conditions.push(isNull(historicalRphTable.day));
  }

  const rows = await db
    .select()
    .from(historicalRphTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(historicalRphTable.year, historicalRphTable.month, historicalRphTable.day);

  res.json(rows);
});

router.post("/historical-rph/upload", requireAdmin, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  const workbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(req.file.buffer as any);

  const rphInserts: {
    year: number; month: number; day?: number | null;
    overallRph: number; assemblyRph: number; paintRph: number;
  }[] = [];

  const libraryInserts: { description: string; category?: string | null; defectType?: string | null }[] = [];

  const rphSheet = workbook.getWorksheet("RPH Data") ?? workbook.getWorksheet(1);
  if (rphSheet) {
    rphSheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const year = Number(row.getCell(1).value);
      const month = Number(row.getCell(2).value);
      const dayRaw = row.getCell(3).value;
      const overallRph = Number(row.getCell(4).value);
      const assemblyRph = Number(row.getCell(5).value);
      const paintRph = Number(row.getCell(6).value);

      if (!year || !month || isNaN(overallRph)) return;

      rphInserts.push({
        year,
        month,
        day: dayRaw ? Number(dayRaw) : null,
        overallRph,
        assemblyRph,
        paintRph,
      });
    });
  }

  const libSheet = workbook.getWorksheet("Defect Library") ?? workbook.getWorksheet(2);
  if (libSheet) {
    libSheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const description = String(row.getCell(1).value ?? "").trim();
      const category = String(row.getCell(2).value ?? "").trim() || null;
      const defectType = String(row.getCell(3).value ?? "").trim() || null;
      if (!description) return;
      libraryInserts.push({ description, category, defectType });
    });
  }

  if (rphInserts.length > 0) {
    await db.insert(historicalRphTable).values(rphInserts);
  }

  if (libraryInserts.length > 0) {
    await db.insert(defectLibraryTable).values(libraryInserts);
  }

  res.json({
    rphRows: rphInserts.length,
    libraryRows: libraryInserts.length,
  });
});

export default router;
