// Customer middleware — reads the signed-in customer from the session cookie.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { userService } from '../services/user.service.js';
import { SESSION_COOKIE, parseCookies } from '../utils/cookies.js';
import { UnauthorizedError } from '../utils/httpError.js';

async function resolveCustomer(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    if (payload.role !== 'customer') return null;
    return userService.getById(payload.sub);
  } catch {
    return null;
  }
}

/** Strict: 401 unless a valid customer session exists. */
export async function requireCustomer(req, res, next) {
  const user = await resolveCustomer(req);
  if (!user) return next(new UnauthorizedError('Sign in required.'));
  req.customer = user;
  next();
}

/** Optional: attach customer when present, continue anonymous otherwise. */
export async function requireCustomerOptional(req, res, next) {
  req.customer = await resolveCustomer(req);
  next();
}
