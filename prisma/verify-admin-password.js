// Check whether a candidate password matches the DB admin hash.
// Password comes from env (CHECK_PW) — never written to disk or printed.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const candidate = process.env.CHECK_PW || '';
const admin = await prisma.admin.findUnique({
  where: { email: (process.env.ADMIN_EMAIL || '').trim().toLowerCase() },
});

if (!admin) {
  console.log('NO_ADMIN_ROW');
} else {
  const ok = candidate ? await bcrypt.compare(candidate, admin.passwordHash) : false;
  console.log(`email=${admin.email} match=${ok}`);
}
await prisma.$disconnect();
