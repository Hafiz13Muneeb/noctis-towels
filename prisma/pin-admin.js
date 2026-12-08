// One-time bootstrap: pin the store-owner Admin from .env and ensure
// the branding Setting row exists. Safe to re-run.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const hash = (process.env.ADMIN_PASSWORD_HASH || '').trim();

if (!email || !hash) {
  console.error('ADMIN_EMAIL / ADMIN_PASSWORD_HASH missing in .env');
  process.exit(1);
}

const adminCount = await prisma.admin.count();
if (adminCount === 0) {
  await prisma.admin.create({ data: { email, passwordHash: hash } });
  console.log(`Admin pinned from .env: ${email}`);
} else {
  console.log('Admin already exists — DB remains the source of truth.');
}

await prisma.setting.upsert({
  where: { id: 'site' },
  update: {},
  create: { whatsappNumber: (process.env.WHATSAPP_NUMBER || '').replace(/\D/g, '') },
});
console.log('Branding settings row ready.');

await prisma.$disconnect();
