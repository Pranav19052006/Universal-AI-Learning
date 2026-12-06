export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface ApiMeta {
  requestId: string;
  timestamp: string;
  pagination?: PaginationMeta;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorDetail {
  field?: string;
  issue: string;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_PW_DOMAIN'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'DATABASE_UNAVAILABLE'
  | 'AI_NOT_CONFIGURED'
  | 'AI_PROVIDER_DISABLED'
  | 'AI_PROVIDER_ERROR'
  | 'AI_PROVIDER_TIMEOUT'
  | 'AI_INVALID_RESPONSE'
  | 'AI_TUTOR_UNAVAILABLE'
  | 'VISION_UNSUPPORTED'
  | 'PAID_MODEL_BLOCKED'
  | 'PAID_MODEL_BUDGET_EXCEEDED'
  | 'MEDIA_EXTRACTION_UNAVAILABLE'
  | 'PW_OFFICIAL_API_NOT_AUTHORIZED'
  | 'INTERNAL_SERVER_ERROR';

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  details?: ApiErrorDetail[];
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorBody;
  meta: ApiMeta;
}

export type DatabaseStatus = 'connected' | 'disconnected';

export interface HealthCheckData {
  status: 'ok' | 'degraded';
  service: string;
  apiVersion: string;
  environment: string;
  uptimeSeconds: number;
  database: {
    status: DatabaseStatus;
    connected: boolean;
    latencyMs?: number;
    message?: string;
  };
  timestamp: string;
}
