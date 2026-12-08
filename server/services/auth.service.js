// Auth service — single admin account, credentials live in env vars only.
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../utils/httpError.js';

export const authService = {
  /**
   * Verify email + password against env-configured admin, mint a JWT.
   * Uses constant-ish work by always running the bcrypt compare.
   */
  async login({ email, password }) {
    const emailOk = email.trim().toLowerCase() === env.adminEmail;
    // Always compare against a hash shape to avoid trivial timing games.
    const passwordOk = await bcrypt.compare(
      password,
      emailOk ? env.adminPasswordHash : '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin',
    );

    if (!emailOk || !passwordOk) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const token = jwt.sign({ sub: env.adminEmail, role: 'admin' }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });

    return {
      token,
      admin: { email: env.adminEmail, role: 'admin' },
    };
  },

  verify(token) {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  },
};
