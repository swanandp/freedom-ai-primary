/**
 * Represents minimal authenticated user info returned by the auth API.
 */
export interface AuthUser {
  /** Unique user identifier */
  id: string | undefined;
  /** Primary email address */
  email: string | null;
}

/**
 * Response data shape for GET /v1/auth/me
 */
export interface MeResponseData {
  user: AuthUser;
}
