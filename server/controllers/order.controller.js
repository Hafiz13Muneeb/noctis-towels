// Order controller — persist WhatsApp-handed-off orders for signed-in customers.
import { orderService } from '../services/order.service.js';
import {
  optionalString,
  requirePhone,
  requirePositiveNumber,
  requireString,
} from '../utils/validate.js';

const orderSchema = (body) => ({
  productId: optionalString(body.productId, 'productId', { max: 40 }),
  productTitle: requireString(body.productTitle, 'productTitle', { min: 2, max: 160 }),
  productPrice: requirePositiveNumber(body.productPrice, 'productPrice', { max: 100_000, label: 'Price' }),
  customerName: requireString(body.customerName, 'customerName', { min: 2, max: 80 }),
  customerPhone: requirePhone(body.customerPhone, 'customerPhone'),
  address: requireString(body.address, 'address', { min: 10, max: 400 }),
});

export const orderController = {
  orderSchema,

  /** POST /api/orders — public; attaches the signed-in customer when present */
  async create(req, res, next) {
    try {
      const order = await orderService.create({ ...req.data, userId: req.customer?.id ?? null });
      res.status(201).json({ ok: true, data: { id: order.id, saved: Boolean(order.userId) } });
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/my/orders — the signed-in customer's history */
  async myOrders(req, res, next) {
    try {
      res.json({ ok: true, data: await orderService.listByUser(req.customer.id) });
    } catch (err) {
      next(err);
    }
  },
};
