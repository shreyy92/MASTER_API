export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
}

export interface ApiKeyAuthContext {
  keyId: string;
  keyPrefix: string;
  userId: string;
  projectId: string;
  scopes: string[];
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AuthenticatedUser;
      apiKeyContext?: ApiKeyAuthContext;
    }
  }
}
