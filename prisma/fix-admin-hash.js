// One-time fix: if ADMIN_PASSWORD_HASH contains a plaintext password,
// convert it to a proper bcrypt hash in place and update the DB admin.
// Never prints the password.
import bcrypt from 'bcryptjs';
import { readFileSync, writeFileSync } from 'node:fs';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const lines = readFileSync('.env', 'utf8').split(/\r?\n/);
const idx = lines.findIndex((l) => l.startsWith('ADMIN_PASSWORD_HASH='));
if (idx === -1) {
  console.error('ADMIN_PASSWORD_HASH line not found');
  process.exit(1);
}

const raw = lines[idx].slice('ADMIN_PASSWORD_HASH='.length).trim();
if (raw.startsWith('$2')) {
  console.log('Already a bcrypt hash — no change needed.');
  process.exit(0);
}

const newHash = await bcrypt.hash(raw, 12);
if (!(await bcrypt.compare(raw, newHash))) {
  console.error('bcrypt self-check failed');
  process.exit(1);
}
lines[idx] = 'ADMIN_PASSWORD_HASH=' + newHash;
writeFileSync('.env', lines.join('\n'));

// DB is the source of truth — update the pinned admin's hash too.
const admin = await prisma.admin.findUnique({ where: { email: process.env.ADMIN_EMAIL.trim().toLowerCase() } });
if (admin) {
  await prisma.admin.update({ where: { id: admin.id }, data: { passwordHash: newHash } });
  console.log('DB admin password hash updated.');
} else {
  await prisma.admin.create({
    data: { email: process.env.ADMIN_EMAIL.trim().toLowerCase(), passwordHash: newHash },
  });
  console.log('DB admin created with the new hash.');
}

console.log('Done: plaintext converted to bcrypt hash (cost 12), verify passed, .env cleaned.');
await prisma.$disconnect();
