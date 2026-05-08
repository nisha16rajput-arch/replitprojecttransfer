import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { hashPassword, verifyPassword } from "../lib/crypto";
import { z } from "zod";

const router: IRouter = Router();

const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "Pass123#";

export async function seedAdmin(): Promise<void> {
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, ADMIN_USERNAME));
  if (existing.length === 0) {
    const passwordHash = await hashPassword(ADMIN_PASSWORD);
    await db.insert(usersTable).values({
      username: ADMIN_USERNAME,
      mobileNumber: "0000000000",
      passwordHash,
      role: "admin",
    });
  }
}

router.post("/auth/register", async (req, res): Promise<void> => {
  const schema = z.object({
    username: z.string().min(1).max(50),
    mobileNumber: z.string().min(6).max(20),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { username, mobileNumber } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (existing.length > 0) {
    res.status(409).json({ error: "Username already taken" });
    return;
  }

  const passwordHash = await hashPassword(mobileNumber);
  const [user] = await db.insert(usersTable).values({
    username,
    mobileNumber,
    passwordHash,
    role: "user",
  }).returning();

  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.role = user.role;

  res.status(201).json({ id: user.id, username: user.username, role: user.role });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const schema = z.object({
    username: z.string().min(1),
    password: z.string().min(1),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const { username, password } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!user) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.role = user.role;

  res.json({ id: user.id, username: user.username, role: user.role });
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/auth/me", (req, res): void => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json({
    id: req.session.userId,
    username: req.session.username,
    role: req.session.role,
  });
});

export default router;
