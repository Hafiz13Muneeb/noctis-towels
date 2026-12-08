// API route registry — clean separation: routes → controllers → services.
import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { requireCustomer, requireCustomerOptional } from '../middleware/customer.js';
import { validate } from '../middleware/validate.js';
import { authController } from '../controllers/auth.controller.js';
import { configController } from '../controllers/config.controller.js';
import { orderController } from '../controllers/order.controller.js';
import { productController } from '../controllers/product.controller.js';
import { settingsController } from '../controllers/settings.controller.js';
import { uploadController } from '../controllers/upload.controller.js';
import { ValidationError } from '../utils/httpError.js';

const router = Router();

// Stricter limiter for credential endpoints.
const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: 'Too many login attempts. Try again later.' },
});

// ── Multer (memory storage → Cloudinary) ─────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    // Any image format is fine — Cloudinary converts/delivers optimised.
    if (file.mimetype && file.mimetype.startsWith('image/')) return cb(null, true);
    cb(
      new ValidationError([
        { field: 'image', message: 'Unsupported file type. Please choose an image (PNG, JPEG, WebP, GIF, AVIF…).' },
      ]),
    );
  },
});

// ── Public ───────────────────────────────────────────────────
// NOTE: /products-all must be registered BEFORE /products/:id,
// otherwise Express matches "products-all" as an :id parameter.
router.get('/config', configController.getPublicConfig);
router.get('/products-all', requireAuth, productController.listAll);
router.get('/products', productController.listPublic);
router.get('/products/:id', productController.getById);

// ── Auth ─────────────────────────────────────────────────────
router.post('/auth/login', loginLimiter, authController.login);
router.get('/auth/me', requireAuth, authController.me);

// ── Customer: Google-only sign-in + session ──────────────────
router.get('/auth/google', authController.googleStart);
router.get('/auth/google/callback', authController.googleCallback);
router.get('/auth/session', requireCustomerOptional, authController.session);
router.post('/auth/logout', authController.logout);

// ── Customer: order history (saved when signed in) ───────────
const orderLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: 'Too many order attempts. Try again later.' },
});
router.post('/orders', orderLimiter, requireCustomerOptional, validate(orderController.orderSchema), orderController.create);
router.get('/my/orders', requireCustomer, orderController.myOrders);

// ── Admin: account credentials (JWT-protected) ───────────────
router.put('/admin/credentials', requireAuth, authController.updateCredentials);

// ── Admin: site branding settings (JWT-protected) ────────────
router.get('/settings', requireAuth, settingsController.get);
router.put('/settings', requireAuth, validate(settingsController.updateSchema), settingsController.update);

// ── Admin: products CRUD (JWT-protected) ─────────────────────
router.post(
  '/products',
  requireAuth,
  validate(productController.productCreateSchema),
  productController.create,
);
router.put('/products/:id', requireAuth, productController.update);
router.delete('/products/:id', requireAuth, productController.remove);

// ── Admin: Cloudinary upload (JWT-protected) ─────────────────
router.post('/uploads', requireAuth, upload.single('image'), uploadController.upload);

export default router;
