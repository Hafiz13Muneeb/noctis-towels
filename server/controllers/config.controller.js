// Public config controller — non-secret values incl. live branding.
import { env } from '../config/env.js';
import { settingsService } from '../services/settings.service.js';

export const configController = {
  /** GET /api/config — storefront bootstrapping values */
  async getPublicConfig(req, res, next) {
    try {
      let settings = null;
      try {
        settings = await settingsService.get();
      } catch (dbErr) {
        // Storefront must still render if the DB blips — fall back to env/defaults.
        console.warn('[configController] settings fetch failed:', dbErr?.message);
      }

      res.json({
        ok: true,
        data: {
          brand: settings?.brandName || 'NOCTIS',
          logoUrl: settings?.logoUrl || null,
          tagline: settings?.tagline || 'Luxury towels · Est. in the dark',
          heroTitleTop: settings?.heroTitleTop || 'TOWELS FROM',
          heroTitleBottom: settings?.heroTitleBottom || 'THE VOID',
          heroSubtitle:
            settings?.heroSubtitle ||
            'Sculptural comfort woven in deep amethyst and obsidian. Every towel leaves the loom pre-cut for orbit — order it in one tap.',
          footerText:
            settings?.footerText ||
            'Towels from the void. Woven in amethyst, delivered to your atmosphere.',
          contactEmail: settings?.contactEmail || null,
          whatsappNumber: settings?.whatsappNumber || env.whatsappNumber,
          googleEnabled: Boolean(env.google.clientId && env.google.clientSecret),
        },
      });
    } catch (err) {
      next(err);
    }
  },
};
