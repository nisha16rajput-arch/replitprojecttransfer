import { Router, type IRouter } from "express";
import { db, scanSessionsTable, defectEntriesTable, defectPhotosTable } from "@workspace/db";
import { gte, lte, and } from "drizzle-orm";
import ExcelJS from "exceljs";

const router: IRouter = Router();

router.get("/export", async (req, res): Promise<void> => {
  const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

  const conditions = [];
  if (startDate) {
    conditions.push(gte(scanSessionsTable.scannedAt, new Date(startDate)));
  }
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    conditions.push(lte(scanSessionsTable.scannedAt, end));
  }

  const sessions = await db
    .select()
    .from(scanSessionsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(scanSessionsTable.scannedAt);

  const defects = await db.select().from(defectEntriesTable).orderBy(defectEntriesTable.createdAt);
  const photos = await db.select().from(defectPhotosTable).orderBy(defectPhotosTable.createdAt);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Defect Tracker";
  workbook.created = new Date();

  // Sessions sheet
  const sessionsSheet = workbook.addWorksheet("Scan Sessions");
  sessionsSheet.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Barcode", key: "barcode", width: 20 },
    { header: "Location", key: "location", width: 20 },
    { header: "Operator", key: "operatorName", width: 20 },
    { header: "Status", key: "status", width: 12 },
    { header: "Defect Count", key: "defectCount", width: 14 },
    { header: "Photo Count", key: "photoCount", width: 12 },
    { header: "Notes", key: "notes", width: 30 },
    { header: "Scanned At", key: "scannedAt", width: 22 },
  ];

  sessionsSheet.getRow(1).font = { bold: true };
  sessionsSheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E40AF" },
  };
  sessionsSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

  sessions.forEach((s) => {
    sessionsSheet.addRow({
      id: s.id,
      barcode: s.barcode,
      location: s.location ?? "",
      operatorName: s.operatorName ?? "",
      status: s.status,
      defectCount: s.defectCount,
      photoCount: s.photoCount,
      notes: s.notes ?? "",
      scannedAt: s.scannedAt ? new Date(s.scannedAt).toLocaleString() : "",
    });
  });

  // Defects sheet
  const defectsSheet = workbook.addWorksheet("Defect Entries");
  defectsSheet.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Session ID", key: "sessionId", width: 12 },
    { header: "Barcode", key: "barcode", width: 20 },
    { header: "Category", key: "category", width: 20 },
    { header: "Severity", key: "severity", width: 12 },
    { header: "Quantity", key: "quantity", width: 10 },
    { header: "Description", key: "description", width: 40 },
    { header: "Created At", key: "createdAt", width: 22 },
  ];

  defectsSheet.getRow(1).font = { bold: true };
  defectsSheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E40AF" },
  };
  defectsSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

  const sessionMap = new Map(sessions.map((s) => [s.id, s.barcode]));
  defects.forEach((d) => {
    defectsSheet.addRow({
      id: d.id,
      sessionId: d.sessionId,
      barcode: sessionMap.get(d.sessionId) ?? "",
      category: d.category,
      severity: d.severity,
      quantity: d.quantity,
      description: d.description ?? "",
      createdAt: d.createdAt ? new Date(d.createdAt).toLocaleString() : "",
    });
  });

  // Photos sheet
  const photosSheet = workbook.addWorksheet("Photos");
  photosSheet.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Session ID", key: "sessionId", width: 12 },
    { header: "Barcode", key: "barcode", width: 20 },
    { header: "Object Path", key: "objectPath", width: 40 },
    { header: "Caption", key: "caption", width: 30 },
    { header: "Created At", key: "createdAt", width: 22 },
  ];

  photosSheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E40AF" },
  };
  photosSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

  photos.forEach((p) => {
    photosSheet.addRow({
      id: p.id,
      sessionId: p.sessionId,
      barcode: sessionMap.get(p.sessionId) ?? "",
      objectPath: p.objectPath,
      caption: p.caption ?? "",
      createdAt: p.createdAt ? new Date(p.createdAt).toLocaleString() : "",
    });
  });

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="defect-report-${new Date().toISOString().split("T")[0]}.xlsx"`);

  await workbook.xlsx.write(res);
  res.end();
});

export default router;
