import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import sessionsRouter from "./sessions";
import defectsRouter from "./defects";
import photosRouter from "./photos";
import statsRouter from "./stats";
import exportRouter from "./exportRoute";
import authRouter, { seedAdmin } from "./auth";
import historicalRphRouter from "./historicalRph";
import defectLibraryRouter from "./defectLibrary";
import activeUsersRouter from "./activeUsers";

const router: IRouter = Router();

router.use(authRouter);

router.use((req: Request, res: Response, next: NextFunction) => {
  const pub = req.path === "/healthz" || req.path.startsWith("/auth/");
  if (pub) return next();
  if (!req.session?.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
});

router.use(healthRouter);
router.use(storageRouter);
router.use(sessionsRouter);
router.use(defectsRouter);
router.use(photosRouter);
router.use(statsRouter);
router.use(exportRouter);
router.use(historicalRphRouter);
router.use(defectLibraryRouter);
router.use(activeUsersRouter);

seedAdmin().catch((err) => console.error("Failed to seed admin:", err));

export default router;
