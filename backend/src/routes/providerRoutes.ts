import { Router } from "express";

import { handleListProviders } from "../controllers/providerController";
import { validateQuery } from "../middleware/validateRequest";
import { listProvidersQuerySchema } from "../validators/providerValidator";

const router = Router();

router.get("/", validateQuery(listProvidersQuerySchema), handleListProviders);

export default router;
