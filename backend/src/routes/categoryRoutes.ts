import { Router } from "express";

import { handleListCategories } from "../controllers/categoryController";
import { validateQuery } from "../middleware/validateRequest";
import { listCategoriesQuerySchema } from "../validators/categoryValidator";

const router = Router();

router.get("/", validateQuery(listCategoriesQuerySchema), handleListCategories);

export default router;
