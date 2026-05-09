import { Router, type IRouter, type Request, type Response } from "express";

interface ActiveUser {
  userId: number;
  username: string;
  role: string;
  path?: string;
  lastSeen: number;
}

const store = new Map<number, ActiveUser>();
const clients = new Set<Response>();
const EXPIRE_MS = 90_000;

function getActiveList(): Omit<ActiveUser, "userId" | "lastSeen">[] {
  const now = Date.now();
  const result: Omit<ActiveUser, "userId" | "lastSeen">[] = [];
  for (const [userId, user] of store) {
    if (now - user.lastSeen > EXPIRE_MS) {
      store.delete(userId);
    } else {
      result.push({ username: user.username, role: user.role, path: user.path });
    }
  }
  return result;
}

function broadcast(): void {
  const data = JSON.stringify(getActiveList());
  for (const res of clients) {
    res.write(`data: ${data}\n\n`);
  }
}

setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const [userId, user] of store) {
    if (now - user.lastSeen > EXPIRE_MS) {
      store.delete(userId);
      changed = true;
    }
  }
  if (changed) broadcast();
}, 60_000);

const router: IRouter = Router();

router.post("/active-users/ping", (req: Request, res: Response): void => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { path } = req.body as { path?: string };
  store.set(req.session.userId, {
    userId: req.session.userId,
    username: req.session.username ?? "",
    role: req.session.role ?? "user",
    path: path ?? store.get(req.session.userId)?.path,
    lastSeen: Date.now(),
  });
  broadcast();
  res.json(getActiveList());
});

router.get("/active-users/stream", (req: Request, res: Response): void => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  clients.add(res);
  res.write(`data: ${JSON.stringify(getActiveList())}\n\n`);

  const keepalive = setInterval(() => {
    res.write(": keepalive\n\n");
  }, 25_000);

  req.on("close", () => {
    clearInterval(keepalive);
    clients.delete(res);
  });
});

export default router;
