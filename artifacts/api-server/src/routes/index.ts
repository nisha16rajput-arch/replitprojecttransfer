import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import sessionsRouter from "./sessions";
import defectsRouter from "./defects";
import photosRouter from "./photos";
import statsRouter from "./stats";
import exportRouter from "./exportRoute";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(sessionsRouter);
router.use(defectsRouter);
router.use(photosRouter);
router.use(statsRouter);
router.use(exportRouter);

export default router;
