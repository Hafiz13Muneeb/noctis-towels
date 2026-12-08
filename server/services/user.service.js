// Customer service — Google users + their order history.
import { prisma } from '../config/db.js';

export const userService = {
  /** Google-only signup: first sign-in creates the row. */
  async upsertFromGoogle(profile) {
    return prisma.user.upsert({
      where: { googleId: profile.googleId },
      update: { email: profile.email, name: profile.name, avatarUrl: profile.avatarUrl },
      create: profile,
    });
  },

  async getById(id) {
    return prisma.user.findUnique({ where: { id } });
  },
};
