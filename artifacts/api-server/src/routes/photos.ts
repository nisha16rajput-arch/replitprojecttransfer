import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, defectPhotosTable, scanSessionsTable } from "@workspace/db";
import {
  ListSessionPhotosParams,
  AddSessionPhotoParams,
  AddSessionPhotoBody,
  DeletePhotoParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sessions/:id/photos", async (req, res): Promise<void> => {
  const params = ListSessionPhotosParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const photos = await db
    .select()
    .from(defectPhotosTable)
    .where(eq(defectPhotosTable.sessionId, params.data.id))
    .orderBy(defectPhotosTable.createdAt);

  res.json(photos);
});

router.post("/sessions/:id/photos", async (req, res): Promise<void> => {
  const params = AddSessionPhotoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AddSessionPhotoBody.safeParse(req.body);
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

  const [photo] = await db
    .insert(defectPhotosTable)
    .values({ ...body.data, sessionId: params.data.id })
    .returning();

  const photoCount = await db
    .select({ count: defectPhotosTable.id })
    .from(defectPhotosTable)
    .where(eq(defectPhotosTable.sessionId, params.data.id));

  await db
    .update(scanSessionsTable)
    .set({ photoCount: photoCount.length })
    .where(eq(scanSessionsTable.id, params.data.id));

  res.status(201).json(photo);
});

router.delete("/photos/:id", async (req, res): Promise<void> => {
  const params = DeletePhotoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [photo] = await db
    .delete(defectPhotosTable)
    .where(eq(defectPhotosTable.id, params.data.id))
    .returning();

  if (!photo) {
    res.status(404).json({ error: "Photo not found" });
    return;
  }

  const photoCount = await db
    .select({ count: defectPhotosTable.id })
    .from(defectPhotosTable)
    .where(eq(defectPhotosTable.sessionId, photo.sessionId));

  await db
    .update(scanSessionsTable)
    .set({ photoCount: photoCount.length })
    .where(eq(scanSessionsTable.id, photo.sessionId));

  res.sendStatus(204);
});

export default router;
