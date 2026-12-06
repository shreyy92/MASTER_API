import { Router } from "express";

import {
  handleGetDatabaseHealth,
  handleGetHealth,
} from "../controllers/healthController";

const router = Router();

router.get("/", handleGetHealth);
router.get("/database", handleGetDatabaseHealth);

export default router;
