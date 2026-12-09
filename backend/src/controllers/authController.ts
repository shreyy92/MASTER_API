import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

import type { createAuthService } from "../services/authService";
import { ApiError } from "../utils/ApiError";
import {
  clearAuthCookies,
  CSRF_COOKIE_NAME,
  issueCsrfCookie,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from "../utils/cookies";
import { sendSuccess } from "../utils/response";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "../validators/authValidator";

export function createAuthController(
  authService: ReturnType<typeof createAuthService>
) {
  return {
    async csrf(req: Request, res: Response): Promise<void> {
      const existing = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
      const csrfToken =
        existing && existing.trim().length >= 16
          ? existing
          : crypto.randomBytes(32).toString("hex");
      issueCsrfCookie(res, csrfToken);
      sendSuccess(res, { csrfToken }, "CSRF token issued");
    },

    async register(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const input = res.locals.validatedBody as RegisterInput;
        const result = await authService.register(input);
        setAuthCookies(res, result.tokens);
        sendSuccess(
          res,
          {
            user: result.user,
            defaultProject: result.defaultProject,
          },
          "User registered successfully",
          201
        );
      } catch (err) {
        next(err);
      }
    },

    async login(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const input = res.locals.validatedBody as LoginInput;
        const result = await authService.login(input);
        setAuthCookies(res, result.tokens);
        sendSuccess(res, { user: result.user }, "Logged in successfully");
      } catch (err) {
        next(err);
      }
    },

    async refresh(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as
          | string
          | undefined;
        const result = await authService.refresh(rawRefresh);
        setAuthCookies(res, result.tokens);
        sendSuccess(res, { user: result.user }, "Session refreshed successfully");
      } catch (err) {
        clearAuthCookies(res);
        next(err);
      }
    },

    async logout(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as
          | string
          | undefined;
        await authService.logout(rawRefresh);
        clearAuthCookies(res);
        sendSuccess(res, { loggedOut: true }, "Logged out successfully");
      } catch (err) {
        next(err);
      }
    },

    async me(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const user = await authService.getCurrentUser(req.user.id);
        sendSuccess(res, user, "User retrieved successfully");
      } catch (err) {
        next(err);
      }
    },

    async changePassword(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const input = res.locals.validatedBody as ChangePasswordInput;
        const result = await authService.changePassword(req.user.id, input);
        setAuthCookies(res, result.tokens);
        sendSuccess(
          res,
          { user: result.user },
          "Password updated successfully"
        );
      } catch (err) {
        next(err);
      }
    },

    async forgotPassword(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const input = res.locals.validatedBody as ForgotPasswordInput;
        const result = await authService.forgotPassword(input);
        sendSuccess(
          res,
          result,
          "If an account exists for that email, a password reset token has been created. Email delivery is not configured in this stage."
        );
      } catch (err) {
        next(err);
      }
    },

    async resetPassword(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const input = res.locals.validatedBody as ResetPasswordInput;
        await authService.resetPassword(input);
        clearAuthCookies(res);
        sendSuccess(
          res,
          { passwordReset: true },
          "Password has been reset successfully"
        );
      } catch (err) {
        next(err);
      }
    },
  };
}
