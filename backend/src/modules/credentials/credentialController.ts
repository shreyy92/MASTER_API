import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../../utils/ApiError";
import { sendSuccess } from "../../utils/response";
import type { createProviderCredentialService } from "../credentials/providerCredentialService";
import type {
  CredentialIdParam,
  ListCredentialsQuery,
  SetupOverviewQuery,
  UpsertCredentialInput,
} from "./credentialValidator";

export function createCredentialController(
  credentialService: ReturnType<typeof createProviderCredentialService>
) {
  return {
    async list(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const query = res.locals.validatedQuery as ListCredentialsQuery;
        const items = await credentialService.listProjectCredentials(
          req.user.id,
          query.projectId
        );
        sendSuccess(res, { items }, "Project provider credentials retrieved");
      } catch (err) {
        next(err);
      }
    },

    async setupOverview(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const query = res.locals.validatedQuery as SetupOverviewQuery;
        const items = await credentialService.listProviderSetupOverview(
          req.user.id,
          query.projectId
        );
        sendSuccess(res, { items }, "Provider credential setup overview retrieved");
      } catch (err) {
        next(err);
      }
    },

    async upsert(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const body = res.locals.validatedBody as UpsertCredentialInput;
        const credential = await credentialService.upsertProjectCredential(
          req.user.id,
          body
        );
        sendSuccess(
          res,
          { credential },
          "Provider credential encrypted and saved securely",
          201
        );
      } catch (err) {
        next(err);
      }
    },

    async remove(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as CredentialIdParam;
        const result = await credentialService.deleteProjectCredential(
          req.user.id,
          id
        );
        sendSuccess(res, result, "Provider credential deleted");
      } catch (err) {
        next(err);
      }
    },

    async reveal(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as CredentialIdParam;
        const result = await credentialService.revealProjectCredential(
          req.user.id,
          id
        );
        sendSuccess(
          res,
          result,
          "Provider credential decrypted for explicit user copy"
        );
      } catch (err) {
        next(err);
      }
    },
  };
}
