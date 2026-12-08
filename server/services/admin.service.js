// Admin service — DB-backed owner account, lazily seeded from .env.
// First run: table empty → seed ADMIN_EMAIL + ADMIN_PASSWORD_HASH.
// After that the DB is the source of truth (panel can change both).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { UnauthorizedError, ValidationError } from '../utils/httpError.js';

const DUMMY_HASH = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';

export const adminService = {
  async ensureSeed() {
    const count = await prisma.admin.count();
    if (count === 0) {
      await prisma.admin.create({
        data: {
          email: env.adminEmail,
          passwordHash: env.adminPasswordHash,
        },
      });
      console.log(`[adminService] Admin seeded from .env: ${env.adminEmail}`);
    }
  },

  async login({ email, password }) {
    await this.ensureSeed();
    const admin = await prisma.admin.findUnique({
      where: { email: email.toLowerCase() },
    });
    // Always run one bcrypt compare (timing hygiene).
    const ok = await bcrypt.compare(password, admin ? admin.passwordHash : DUMMY_HASH);
    if (!admin || !ok) {
      throw new UnauthorizedError('Invalid email or password.');
    }
    const token = jwt.sign(
      { sub: admin.id, role: 'admin', email: admin.email },
      env.jwtSecret,
      { algorithm: 'HS256', expiresIn: env.jwtExpiresIn },
    );
    return { token, admin: { id: admin.id, email: admin.email, role: 'admin' } };
  },

  /**
   * Change email and/or password. Requires the CURRENT (original) password.
   */
  async updateCredentials(adminId, { currentPassword, newEmail, newPassword }) {
    const admin = await prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) throw new UnauthorizedError('Session invalid — log in again.');

    const ok = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!ok) throw new UnauthorizedError('Current password is incorrect.');

    const data = {};
    if (newEmail !== undefined) {
      if (newEmail !== admin.email) {
        const taken = await prisma.admin.findUnique({ where: { email: newEmail } });
        if (taken) throw new ValidationError([{ field: 'newEmail', message: 'That email is already in use.' }]);
        data.email = newEmail;
      }
    }
    if (newPassword !== undefined) {
      data.passwordHash = await bcrypt.hash(newPassword, 12);
    }
    if (Object.keys(data).length === 0) {
      throw new ValidationError([{ field: 'form', message: 'Nothing to update — provide a new email or password.' }]);
    }

    const updated = await prisma.admin.update({ where: { id: adminId }, data });
    return { email: updated.email };
  },

  verify(token) {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  },
};
