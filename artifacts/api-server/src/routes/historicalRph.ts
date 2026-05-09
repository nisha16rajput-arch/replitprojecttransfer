import { Router, type IRouter } from "express";
import multer from "multer";
import ExcelJS from "exceljs";
import { db, historicalRphTable, defectLibraryTable } from "@workspace/db";
import { and, gte, lte } from "drizzle-orm";
import { requireAdmin } from "../middleware/requireAuth";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

function parseMonth(value: ExcelJS.CellValue): number {
  if (typeof value === "number") return Math.round(value);
  const str = String(value ?? "").trim().toLowerCase();
  const map: Record<string, number> = {
    january: 1, jan: 1,
    february: 2, feb: 2,
    march: 3, mar: 3,
    april: 4, apr: 4,
    may: 5,
    june: 6, jun: 6,
    july: 7, jul: 7,
    august: 8, aug: 8,
    september: 9, sep: 9, sept: 9,
    october: 10, oct: 10,
    november: 11, nov: 11,
    december: 12, dec: 12,
  };
  if (map[str]) return map[str];
  const n = parseInt(str);
  return isNaN(n) ? 0 : n;
}

function numCell(row: ExcelJS.Row, col: number): number {
  const v = row.getCell(col).value;
  if (typeof v === "number") return v;
  const n = parseFloat(String(v ?? ""));
  return isNaN(n) ? 0 : n;
}

router.get("/historical-rph", async (req, res): Promise<void> => {
  const { startMonth, endMonth } = req.query;

  const conditions = [];
  if (startMonth) conditions.push(gte(historicalRphTable.month, Number(startMonth)));
  if (endMonth) conditions.push(lte(historicalRphTable.month, Number(endMonth)));

  const rows = await db
    .select()
    .from(historicalRphTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(historicalRphTable.year, historicalRphTable.month);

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
    year: number;
    month: number;
    day: null;
    overallRph: number;
    v1PlusRph: number | null;
    v1Rph: number | null;
    v2Rph: number | null;
    assemblyRph: number;
    paintRph: number;
  }[] = [];

  const currentYear = new Date().getFullYear();

  const rphSheet = workbook.getWorksheet(1);
  if (rphSheet) {
    rphSheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const month = parseMonth(row.getCell(1).value);
      if (!month || month < 1 || month > 12) return;

      const overallRph = numCell(row, 2);
      const v1PlusRph = numCell(row, 3);
      const v1Rph = numCell(row, 4);
      const v2Rph = numCell(row, 5);
      const assemblyRph = numCell(row, 6);
      const paintRph = numCell(row, 7);

      rphInserts.push({
        year: currentYear,
        month,
        day: null,
        overallRph,
        v1PlusRph: isNaN(v1PlusRph) ? null : v1PlusRph,
        v1Rph: isNaN(v1Rph) ? null : v1Rph,
        v2Rph: isNaN(v2Rph) ? null : v2Rph,
        assemblyRph,
        paintRph,
      });
    });
  }

  const libSheet = workbook.getWorksheet("Defect Library");
  const libraryInserts: { description: string; category?: string | null; defectType?: string | null }[] = [];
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

  await db.delete(historicalRphTable);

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
