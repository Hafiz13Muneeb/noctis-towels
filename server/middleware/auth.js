// JWT bearer auth — protects every admin write endpoint.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../utils/httpError.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new UnauthorizedError('Missing bearer token.'));
  }

  try {
    req.user = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    // Customer JWTs are valid tokens too — but they must never reach
    // admin-only routes. Anything that is not explicitly an admin is rejected.
    if (req.user?.role !== 'admin') {
      return next(new UnauthorizedError('Admin access required.'));
    }
    return next();
  } catch {
    return next(new UnauthorizedError('Invalid or expired token.'));
  }
}
