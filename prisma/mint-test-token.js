// Test helper: mint a short-lived admin token (same JWT_SECRET + DB row).
// Used only to exercise protected endpoints in this session's testing.
import 'dotenv/config';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const admin = await prisma.admin.findUnique({ where: { email: process.env.ADMIN_EMAIL.trim().toLowerCase() } });
if (!admin) {
  console.error('No admin row');
  process.exit(1);
}
console.log(jwt.sign({ sub: admin.id, role: 'admin', email: admin.email }, process.env.JWT_SECRET, { expiresIn: '2h' }));
await prisma.$disconnect();
