// Settings controller — site branding CRUD for the admin panel.
import { settingsService } from '../services/settings.service.js';
import { ValidationError } from '../utils/httpError.js';
import {
  optionalString,
  requireEmailOptional,
  requireString,
} from '../utils/validate.js';

function whatsappDigits(value, field) {
  if (value === undefined || value === null || value === '') return '';
  const digits = String(value).replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) {
    throw new ValidationError([{ field, message: 'WhatsApp number must contain 7–15 digits.' }]);
  }
  return digits;
}

const updateSchema = (body) => ({
  brandName: requireString(body.brandName, 'brandName', { min: 1, max: 40, label: 'Brand name' }),
  logoUrl: optionalString(body.logoUrl, 'logoUrl', { max: 1024, label: 'Logo URL' }) || null,
  tagline: requireString(body.tagline, 'tagline', { min: 1, max: 160, label: 'Tagline' }),
  heroTitleTop: requireString(body.heroTitleTop, 'heroTitleTop', { min: 1, max: 60, label: 'Hero title (top)' }),
  heroTitleBottom: requireString(body.heroTitleBottom, 'heroTitleBottom', { min: 1, max: 60, label: 'Hero title (bottom)' }),
  heroSubtitle: requireString(body.heroSubtitle, 'heroSubtitle', { min: 10, max: 400, label: 'Hero subtitle' }),
  whatsappNumber: whatsappDigits(body.whatsappNumber, 'whatsappNumber'),
  contactEmail: requireEmailOptional(body.contactEmail, 'contactEmail'),
  footerText: requireString(body.footerText, 'footerText', { min: 1, max: 300, label: 'Footer text' }),
});

export const settingsController = {
  updateSchema,

  /** GET /api/settings — full record for the admin panel */
  async get(req, res, next) {
    try {
      res.json({ ok: true, data: await settingsService.get() });
    } catch (err) {
      next(err);
    }
  },

  /** PUT /api/settings — update branding */
  async update(req, res, next) {
    try {
      res.json({ ok: true, data: await settingsService.update(req.data) });
    } catch (err) {
      next(err);
    }
  },
};
