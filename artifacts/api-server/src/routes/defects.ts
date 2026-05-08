import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, defectEntriesTable, scanSessionsTable } from "@workspace/db";
import {
  ListSessionDefectsParams,
  CreateDefectEntryParams,
  CreateDefectEntryBody,
  UpdateDefectEntryParams,
  UpdateDefectEntryBody,
  DeleteDefectEntryParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../middleware/requireAuth";

const router: IRouter = Router();

router.get("/sessions/:id/defects", async (req, res): Promise<void> => {
  const params = ListSessionDefectsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const defects = await db
    .select()
    .from(defectEntriesTable)
    .where(eq(defectEntriesTable.sessionId, params.data.id))
    .orderBy(defectEntriesTable.createdAt);

  res.json(defects);
});

router.post("/sessions/:id/defects", async (req, res): Promise<void> => {
  const params = CreateDefectEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = CreateDefectEntryBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [session] = await db
    .select({ id: scanSessionsTable.id })
    .from(scanSessionsTable)
    .where(eq(scanSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const [defect] = await db
    .insert(defectEntriesTable)
    .values({ ...body.data, sessionId: params.data.id })
    .returning();

  await db
    .update(scanSessionsTable)
    .set({ defectCount: await getDefectCount(params.data.id) })
    .where(eq(scanSessionsTable.id, params.data.id));

  res.status(201).json(defect);
});

router.patch("/sessions/:id/defects/:defectId", async (req, res): Promise<void> => {
  const params = UpdateDefectEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateDefectEntryBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [defect] = await db
    .update(defectEntriesTable)
    .set(body.data)
    .where(
      and(
        eq(defectEntriesTable.id, params.data.defectId),
        eq(defectEntriesTable.sessionId, params.data.id)
      )
    )
    .returning();

  if (!defect) {
    res.status(404).json({ error: "Defect not found" });
    return;
  }

  res.json(defect);
});

router.delete("/sessions/:id/defects/:defectId", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteDefectEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [defect] = await db
    .delete(defectEntriesTable)
    .where(
      and(
        eq(defectEntriesTable.id, params.data.defectId),
        eq(defectEntriesTable.sessionId, params.data.id)
      )
    )
    .returning();

  if (!defect) {
    res.status(404).json({ error: "Defect not found" });
    return;
  }

  await db
    .update(scanSessionsTable)
    .set({ defectCount: await getDefectCount(params.data.id) })
    .where(eq(scanSessionsTable.id, params.data.id));

  res.sendStatus(204);
});

async function getDefectCount(sessionId: number): Promise<number> {
  const result = await db
    .select({ count: defectEntriesTable.id })
    .from(defectEntriesTable)
    .where(eq(defectEntriesTable.sessionId, sessionId));
  return result.length;
}

export default router;
