import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Factory for rate limiter on public POST endpoints (enquiries & sell-requests).
 * Limits to 10 requests per 15-minute window; the 11th rapid POST returns 429.
 */
export function createPublicPostLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many requests submitted. Please wait a few minutes and try again.',
    },
  });
}

/**
 * Rate limiter for staff login attempts.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 100 : 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts. Please try again in 15 minutes.',
  },
});

/**
 * Rate limiter for sensitive authenticated account changes (email & password updates).
 */
export function createAccountMutationLimiter(
  maxRequests = env.NODE_ENV === 'test' ? 100 : 10
) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many account update attempts. Please try again in 15 minutes.',
    },
  });
}
