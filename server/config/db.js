// Singleton PrismaClient shared across the process.
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
