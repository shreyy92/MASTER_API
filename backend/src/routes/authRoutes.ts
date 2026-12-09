import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { createAuthController } from "../controllers/authController";
import { requireAuth } from "../middleware/authMiddleware";
import { requireCsrf } from "../middleware/csrfMiddleware";
import {
  authRateLimiter,
  passwordResetRateLimiter,
} from "../middleware/rateLimiter";
import { validateBody } from "../middleware/validateRequest";
import { createAuthService } from "../services/authService";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../validators/authValidator";

export function createAuthRouter(
  db?: PrismaClient,
  rateLimiter: RequestHandler = authRateLimiter,
  resetLimiter: RequestHandler = passwordResetRateLimiter
): Router {
  const router = Router();
  const authService = createAuthService(db);
  const controller = createAuthController(authService);

  router.get("/csrf", controller.csrf);
  router.post(
    "/register",
    rateLimiter,
    validateBody(registerSchema),
    controller.register
  );
  router.post(
    "/login",
    rateLimiter,
    validateBody(loginSchema),
    controller.login
  );
  router.post("/refresh", rateLimiter, requireCsrf, controller.refresh);
  router.post("/logout", requireCsrf, controller.logout);
  router.get("/me", requireAuth, controller.me);
  router.post(
    "/change-password",
    requireAuth,
    requireCsrf,
    validateBody(changePasswordSchema),
    controller.changePassword
  );
  router.post(
    "/forgot-password",
    resetLimiter,
    validateBody(forgotPasswordSchema),
    controller.forgotPassword
  );
  router.post(
    "/reset-password",
    resetLimiter,
    validateBody(resetPasswordSchema),
    controller.resetPassword
  );

  return router;
}
