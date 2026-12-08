// Cleanup: remove anonymous test orders created during endpoint testing.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const gone = await prisma.order.deleteMany({ where: { userId: null, customerName: 'Test Customer' } });
console.log('cleaned test orders:', gone.count);
await prisma.$disconnect();
