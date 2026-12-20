import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { HttpError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import {
  getAuthCookieOptions,
  getClearCookieOptions,
  requireAuth,
  signAuthToken,
} from '../middleware/auth.js';
import { createCsrfProtection } from '../middleware/csrf.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { loginSchema } from '../schemas/validation.js';

export const authRouter = Router();

/**
 * POST /api/auth/login
 */
authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password, rememberMe } = loginSchema.parse(req.body);

    const staff = await prisma.staff.findUnique({
      where: { email },
    });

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
      },
      rememberMe ? undefined : '12h'
    );

    res.cookie(env.COOKIE_NAME, token, getAuthCookieOptions(rememberMe));
    res.json({
      staff: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: staff.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/logout
 */
authRouter.post('/logout', createCsrfProtection(), (_req, res) => {
  res.clearCookie(env.COOKIE_NAME, getClearCookieOptions());
  res.json({ ok: true });
});

/**
 * GET /api/auth/me
 */
authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ staff: req.staff });
});
