// Settings service — single-row site branding, editable from the admin panel.
import { prisma } from '../config/db.js';

export const settingsService = {
  async ensureSeed() {
    await prisma.setting.upsert({
      where: { id: 'site' },
      update: {},
      create: {},
    });
  },

  async get() {
    await this.ensureSeed();
    return prisma.setting.findUnique({ where: { id: 'site' } });
  },

  async update(data) {
    await this.ensureSeed();
    return prisma.setting.update({ where: { id: 'site' }, data });
  },
};
