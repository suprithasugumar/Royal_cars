import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import {
  createRequireAuth,
  getAuthCookieOptions,
  getClearCookieOptions,
  signAuthToken,
} from '../middleware/auth.js';
import {
  createCsrfProtection,
  type CsrfOptions,
} from '../middleware/csrf.js';
import {
  authLimiter,
  createAccountMutationLimiter,
} from '../middleware/rateLimit.js';
import {
  changeEmailSchema,
  changePasswordSchema,
  loginSchema,
} from '../schemas/validation.js';

export interface AuthStaffRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  passwordHash: string;
  tokenVersion: number;
}

export interface AuthStore {
  findByEmail(email: string): Promise<AuthStaffRecord | null>;
  findById(id: string): Promise<AuthStaffRecord | null>;
  updateEmailAndBumpTokenVersion(
    id: string,
    email: string
  ): Promise<AuthStaffRecord>;
  updatePasswordAndBumpTokenVersion(
    id: string,
    passwordHash: string
  ): Promise<AuthStaffRecord>;
}

const prismaAuthStore: AuthStore = {
  findByEmail: (email) =>
    prisma.staff.findUnique({ where: { email } }),
  findById: (id) =>
    prisma.staff.findUnique({ where: { id } }),
  updateEmailAndBumpTokenVersion: (id, email) =>
    prisma.staff.update({
      where: { id },
      data: { email, tokenVersion: { increment: 1 } },
    }),
  updatePasswordAndBumpTokenVersion: (id, passwordHash) =>
    prisma.staff.update({
      where: { id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    }),
};

function sanitizeStaff(staff: AuthStaffRecord) {
  return {
    id: staff.id,
    name: staff.name,
    email: staff.email,
    phone: staff.phone,
    role: staff.role,
  };
}

export interface AuthRouterOptions {
  csrf?: CsrfOptions;
  accountRateLimitMax?: number;
}

export function createAuthRouter(
  store: AuthStore = prismaAuthStore,
  options: AuthRouterOptions = {}
) {
  const router = Router();
  const requireAuthMiddleware = createRequireAuth({
    findStaffById: async (id) => {
      const record = await store.findById(id);
      if (!record) return null;
      return {
        id: record.id,
        name: record.name,
        email: record.email,
        phone: record.phone,
        role: record.role,
        tokenVersion: record.tokenVersion,
      };
    },
  });
  const csrfMiddleware = createCsrfProtection(options.csrf);
  const accountMutationLimiter = createAccountMutationLimiter(
    options.accountRateLimitMax
  );

  /**
   * POST /api/auth/login
   */
  router.post('/login', authLimiter, async (req, res, next) => {
    try {
      const { email, password, rememberMe } = loginSchema.parse(req.body);

      const staff = await store.findByEmail(email);
      if (!staff) {
        throw new HttpError(401, 'Invalid email or password');
      }

      const valid = await bcrypt.compare(password, staff.passwordHash);
      if (!valid) {
        throw new HttpError(401, 'Invalid email or password');
      }

      const token = signAuthToken(
        {
          sub: staff.id,
          email: staff.email,
          role: staff.role,
          tokenVersion: staff.tokenVersion,
        },
        rememberMe ? undefined : '12h'
      );

      res.cookie(env.COOKIE_NAME, token, getAuthCookieOptions(rememberMe));
      res.json({ staff: sanitizeStaff(staff) });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/auth/logout
   */
  router.post('/logout', csrfMiddleware, (_req, res) => {
    res.clearCookie(env.COOKIE_NAME, getClearCookieOptions());
    res.json({ ok: true });
  });

  /**
   * GET /api/auth/me
   */
  router.get('/me', requireAuthMiddleware, (req, res) => {
    res.json({ staff: req.staff });
  });

  /**
   * PATCH /api/auth/email
   * Authenticated, CSRF-protected, rate-limited email change with password verification.
   */
  router.patch(
    '/email',
    csrfMiddleware,
    requireAuthMiddleware,
    accountMutationLimiter,
    async (req, res, next) => {
      try {
        const { currentPassword, newEmail } = changeEmailSchema.parse(req.body);
        const staff = await store.findById(req.staff!.id);
        if (!staff) {
          throw new HttpError(401, 'Staff account no longer exists');
        }

        const validPassword = await bcrypt.compare(
          currentPassword,
          staff.passwordHash
        );
        if (!validPassword) {
          throw new HttpError(401, 'Current password is incorrect');
        }

        if (newEmail === staff.email.toLowerCase()) {
          throw new HttpError(
            400,
            'New email must be different from your current email'
          );
        }

        const duplicate = await store.findByEmail(newEmail);
        if (duplicate && duplicate.id !== staff.id) {
          throw new HttpError(409, 'An account with this email already exists');
        }

        const updated = await store.updateEmailAndBumpTokenVersion(
          staff.id,
          newEmail
        );

        const refreshedToken = signAuthToken({
          sub: updated.id,
          email: updated.email,
          role: updated.role,
          tokenVersion: updated.tokenVersion,
        });

        res.cookie(env.COOKIE_NAME, refreshedToken, getAuthCookieOptions(true));
        res.json({ staff: sanitizeStaff(updated) });
      } catch (err) {
        next(err);
      }
    }
  );

  /**
   * PATCH /api/auth/password
   * Authenticated, CSRF-protected, rate-limited password change with session invalidation.
   */
  router.patch(
    '/password',
    csrfMiddleware,
    requireAuthMiddleware,
    accountMutationLimiter,
    async (req, res, next) => {
      try {
        const { currentPassword, newPassword } = changePasswordSchema.parse(
          req.body
        );
        const staff = await store.findById(req.staff!.id);
        if (!staff) {
          throw new HttpError(401, 'Staff account no longer exists');
        }

        const validPassword = await bcrypt.compare(
          currentPassword,
          staff.passwordHash
        );
        if (!validPassword) {
          throw new HttpError(401, 'Current password is incorrect');
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);
        const updated = await store.updatePasswordAndBumpTokenVersion(
          staff.id,
          passwordHash
        );

        const refreshedToken = signAuthToken({
          sub: updated.id,
          email: updated.email,
          role: updated.role,
          tokenVersion: updated.tokenVersion,
        });

        res.cookie(env.COOKIE_NAME, refreshedToken, getAuthCookieOptions(true));
        res.json({
          ok: true,
          message: 'Password updated successfully',
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}

export const authRouter = createAuthRouter();
