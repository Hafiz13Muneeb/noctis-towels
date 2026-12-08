// Product controller — thin layer: validate → service → JSON envelope.
import { productService } from '../services/product.service.js';
import { uploadService } from '../services/upload.service.js';
import { ValidationError } from '../utils/httpError.js';
import {
  optionalBoolean,
  optionalString,
  requirePositiveNumber,
  requireString,
  requireUrl,
} from '../utils/validate.js';

// ── Schemas ──────────────────────────────────────────────────
const productCreateSchema = (body) => ({
  title: requireString(body.title, 'title', { min: 2, max: 120 }),
  price: requirePositiveNumber(body.price, 'price', { max: 100_000 }),
  description: requireString(body.description, 'description', { min: 10, max: 2_000 }),
  material: requireString(body.material, 'material', { min: 3, max: 300 }),
  imageUrl: requireUrl(body.imageUrl, 'imageUrl'),
  isActive: optionalBoolean(body.isActive, 'isActive', true),
});

const productUpdateSchema = (body) => {
  const data = {};
  if (body.title !== undefined)
    data.title = requireString(body.title, 'title', { min: 2, max: 120 });
  if (body.price !== undefined)
    data.price = requirePositiveNumber(body.price, 'price', { max: 100_000 });
  if (body.description !== undefined)
    data.description = requireString(body.description, 'description', { min: 10, max: 2_000 });
  if (body.material !== undefined)
    data.material = requireString(body.material, 'material', { min: 3, max: 300 });
  if (body.imageUrl !== undefined) data.imageUrl = requireUrl(body.imageUrl, 'imageUrl');
  if (body.isActive !== undefined) data.isActive = optionalBoolean(body.isActive, 'isActive');
  if (Object.keys(data).length === 0) {
    throw new ValidationError([{ field: 'body', message: 'No editable fields supplied.' }]);
  }
  return data;
};

// ── Actions ──────────────────────────────────────────────────
export const productController = {
  /** GET /api/products — public storefront list */
  async listPublic(req, res, next) {
    try {
      res.json({ ok: true, data: await productService.listPublic() });
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/products/all — admin list (auth) */
  async listAll(req, res, next) {
    try {
      res.json({ ok: true, data: await productService.listAll() });
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/products/:id — public single product */
  async getById(req, res, next) {
    try {
      res.json({ ok: true, data: await productService.getById(req.params.id) });
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/products — create (auth) */
  async create(req, res, next) {
    try {
      const product = await productService.create(req.data);
      res.status(201).json({ ok: true, data: product });
    } catch (err) {
      next(err);
    }
  },

  /** PUT /api/products/:id — full/partial update (auth) */
  async update(req, res, next) {
    try {
      const data = productUpdateSchema(req.body ?? {});
      const product = await productService.update(req.params.id, data);
      res.json({ ok: true, data: product });
    } catch (err) {
      next(err);
    }
  },

  /** DELETE /api/products/:id — delete (auth); best-effort image cleanup */
  async remove(req, res, next) {
    try {
      const existing = await productService.getById(req.params.id);
      await productService.remove(req.params.id);
      // Cloudinary URLs contain the public_id as the final path segment.
      const publicId = existing.imageUrl?.split('/').pop()?.split('.')[0];
      if (existing.imageUrl?.includes('res.cloudinary.com') && publicId) {
        await uploadService.destroyImage(`noctis/products/${publicId}`);
      }
      res.json({ ok: true, data: { id: req.params.id } });
    } catch (err) {
      next(err);
    }
  },

  // Re-exported schemas for the router
  productCreateSchema,
};
