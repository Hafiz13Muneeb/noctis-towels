// Product service — the only place that touches the Prisma Product model.
import { prisma } from '../config/db.js';
import { NotFoundError } from '../utils/httpError.js';

const DECIMAL_FIELDS = ['price'];

/** Prisma Decimal doesn't JSON-serialize nicely — flatten to plain numbers. */
function toPlain(product) {
  if (!product) return product;
  const plain = { ...product };
  for (const field of DECIMAL_FIELDS) {
    if (plain[field] !== undefined && plain[field] !== null) {
      plain[field] = Number(plain[field]);
    }
  }
  return plain;
}

export const productService = {
  /** Public storefront list — active products only, newest first. */
  async listPublic() {
    const rows = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toPlain);
  },

  /** Admin list — includes inactive products. */
  async listAll() {
    const rows = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(toPlain);
  },

  async getById(id) {
    const row = await prisma.product.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Product not found.');
    return toPlain(row);
  },

  async create(data) {
    return toPlain(await prisma.product.create({ data }));
  },

  async update(id, data) {
    await this.getById(id); // 404 if missing
    return toPlain(await prisma.product.update({ where: { id }, data }));
  },

  async remove(id) {
    await this.getById(id); // 404 if missing
    await prisma.product.delete({ where: { id } });
    return { id };
  },

  async count() {
    return prisma.product.count();
  },
};
