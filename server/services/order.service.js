// Order service — WhatsApp-handed-off orders, saved for signed-in customers.
import { prisma } from '../config/db.js';

export const orderService = {
  async create({ userId, productId, productTitle, productPrice, customerName, customerPhone, address }) {
    return prisma.order.create({
      data: {
        userId: userId || null,
        productId: productId || null,
        productTitle,
        productPrice,
        customerName,
        customerPhone,
        address,
        status: 'sent',
      },
    });
  },

  async listByUser(userId) {
    const rows = await prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((row) => ({ ...row, productPrice: Number(row.productPrice) }));
  },
};
