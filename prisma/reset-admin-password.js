// Reset the admin password to a freshly generated one and print it ONCE.
// Updates both .env (bcrypt hash) and the DB admin row.
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
const password = Array.from({ length: 18 }, () => alphabet[randomInt(alphabet.length)]).join('');
const hash = await bcrypt.hash(password, 12);

// 1) .env
const lines = readFileSync('.env', 'utf8').split(/\r?\n/);
const idx = lines.findIndex((l) => l.startsWith('ADMIN_PASSWORD_HASH='));
if (idx === -1) {
  console.error('ADMIN_PASSWORD_HASH line not found');
  process.exit(1);
}
lines[idx] = 'ADMIN_PASSWORD_HASH=' + hash;
writeFileSync('.env', lines.join('\n'));

// 2) DB admin (source of truth)
const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
const admin = await prisma.admin.findUnique({ where: { email } });
if (admin) {
  await prisma.admin.update({ where: { id: admin.id }, data: { passwordHash: hash } });
} else {
  await prisma.admin.create({ data: { email, passwordHash: hash } });
}

console.log('ADMIN_EMAIL: ' + email);
console.log('ADMIN_PASSWORD (new, shown once): ' + password);
console.log('Stored as bcrypt hash in .env and in the database.');
await prisma.$disconnect();
