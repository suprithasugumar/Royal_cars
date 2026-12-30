import type { CookieOptions, NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export interface AuthPayload {
  sub: string;
  email: string;
  role: string;
  tokenVersion?: number;
}

export interface AuthenticatedStaffRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  tokenVersion: number;
}

export interface AuthStaffLookup {
  findStaffById(id: string): Promise<AuthenticatedStaffRecord | null>;
}

const defaultStaffLookup: AuthStaffLookup = {
  findStaffById: (id) =>
    prisma.staff.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        tokenVersion: true,
      },
    }),
};

declare global {
  namespace Express {
    interface Request {
      staff?: {
        id: string;
        name: string;
        email: string;
        phone: string;
        role: string;
      };
    }
  }
}

export function signAuthToken(
  payload: AuthPayload,
  expiresInOverride?: string
): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: (expiresInOverride ?? env.JWT_EXPIRES_IN) as jwt.SignOptions['expiresIn'],
  });
}

export function getClearCookieOptions(
  nodeEnv: string = env.NODE_ENV
): CookieOptions {
  const isProd = nodeEnv === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
  };
}

export function getAuthCookieOptions(
  rememberMe = true,
  nodeEnv: string = env.NODE_ENV
): CookieOptions {
  return {
    ...getClearCookieOptions(nodeEnv),
    ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  };
}

export function createRequireAuth(
  lookup: AuthStaffLookup = defaultStaffLookup
) {
  return async function requireAuthMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const cookieToken = req.cookies?.[env.COOKIE_NAME] as string | undefined;
      const authHeader = req.headers.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length).trim()
          : undefined;

      const token = cookieToken || bearerToken;
      if (!token) {
        throw new HttpError(401, 'Authentication required');
      }

      let decoded: AuthPayload;
      try {
        decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
      } catch {
        throw new HttpError(401, 'Invalid or expired session');
      }

      const staff = await lookup.findStaffById(decoded.sub);

      if (!staff) {
        throw new HttpError(401, 'Staff account no longer exists');
      }

      if ((decoded.tokenVersion ?? 0) !== staff.tokenVersion) {
        throw new HttpError(
          401,
          'Session expired due to security update. Please sign in again.'
        );
      }

      req.staff = {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: staff.role,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireAuth = createRequireAuth();

export function requireManager(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.staff || req.staff.role !== 'MANAGER') {
    next(new HttpError(403, 'Manager role required'));
    return;
  }
  next();
}
