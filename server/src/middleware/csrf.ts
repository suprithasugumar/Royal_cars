import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface CsrfOptions {
  cookieName?: string;
  allowedOrigins?: string[];
  isProduction?: boolean;
}

/**
 * Protects cookie-authenticated state-changing endpoints against CSRF:
 * - Safe methods (GET/HEAD/OPTIONS) pass through.
 * - Bearer-only clients (no auth cookie sent) are unaffected.
 * - When an auth cookie is present on POST/PUT/PATCH/DELETE:
 *   1) Validates Origin (or Referer origin) against the strict allowlist.
 *   2) In production, requires an Origin/Referer header plus `X-Requested-With`
 *      custom header (forces CORS preflight, blocking simple HTML form/beacon CSRF).
 */
export function createCsrfProtection(options: CsrfOptions = {}) {
  const cookieName = options.cookieName ?? env.COOKIE_NAME;
  const allowedOrigins = options.allowedOrigins ?? env.CORS_ORIGINS;
  const isProduction = options.isProduction ?? env.NODE_ENV === 'production';

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const hasSessionCookie = Boolean(req.cookies?.[cookieName]);
    if (!hasSessionCookie) {
      next();
      return;
    }

    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    if (originHeader) {
      if (!allowedOrigins.includes(originHeader)) {
        next(new HttpError(403, 'CSRF check failed: disallowed origin'));
        return;
      }
    } else if (refererHeader) {
      try {
        const refOrigin = new URL(refererHeader).origin;
        if (!allowedOrigins.includes(refOrigin)) {
          next(new HttpError(403, 'CSRF check failed: disallowed referer'));
          return;
        }
      } catch {
        next(new HttpError(403, 'CSRF check failed: invalid referer'));
        return;
      }
    } else if (isProduction) {
      next(new HttpError(403, 'CSRF check failed: missing Origin header'));
      return;
    }

    if (isProduction && !req.headers['x-requested-with']) {
      next(
        new HttpError(403, 'CSRF check failed: missing X-Requested-With header')
      );
      return;
    }

    next();
  };
}
