// Auth controller — admin login (DB-backed), Google OAuth flow,
// customer session cookie, and admin credential changes.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { adminService } from '../services/admin.service.js';
import { googleAuthService } from '../services/google.auth.service.js';
import { userService } from '../services/user.service.js';
import { OAUTH_STATE_COOKIE, clearSessionCookie, parseCookies, randomState, setSessionCookie } from '../utils/cookies.js';
import { requireEmail, requireString } from '../utils/validate.js';

const loginSchema = (body) => ({
  email: requireEmail(body.email, 'email'),
  password: requireString(body.password, 'password', { min: 6, max: 128, label: 'Password' }),
});

const credentialsSchema = (body) => {
  const currentPassword = requireString(body.currentPassword, 'currentPassword', {
    min: 6, max: 128, label: 'Current password',
  });
  const newEmail = body.newEmail ? requireEmail(body.newEmail, 'newEmail') : undefined;
  const newPassword = body.newPassword
    ? requireString(body.newPassword, 'newPassword', { min: 8, max: 128, label: 'New password' })
    : undefined;
  if (!newEmail && !newPassword) {
    // surfaced as a validation detail by the service
  }
  return { currentPassword, newEmail, newPassword };
};

export const authController = {
  /** POST /api/auth/login — store owner (DB-backed) */
  async login(req, res, next) {
    try {
      const data = loginSchema(req.body ?? {});
      const result = await adminService.login(data);
      res.json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/auth/me — validate an admin Bearer token */
  async me(req, res, next) {
    try {
      res.json({ ok: true, data: { email: req.user.email || req.user.sub, role: req.user.role } });
    } catch (err) {
      next(err);
    }
  },

  /** PUT /api/admin/credentials — change own email/password (old password required) */
  async updateCredentials(req, res, next) {
    try {
      const data = credentialsSchema(req.body ?? {});
      const result = await adminService.updateCredentials(req.user.sub, data);
      res.json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // ── Google OAuth (customers) ────────────────────────────────
  /** GET /api/auth/google → consent screen */
  async googleStart(req, res) {
    if (!googleAuthService.isConfigured()) {
      return res.redirect('/?authError=google_not_configured');
    }
    const state = randomState();
    const stateCookie = [
      `${OAUTH_STATE_COOKIE}=${state}`,
      'HttpOnly',
      'Path=/',
      'SameSite=Lax',
      'Max-Age=600',
    ];
    if (env.isProd) stateCookie.push('Secure');
    res.append('Set-Cookie', stateCookie.join('; '));
    return res.redirect(googleAuthService.buildConsentUrl(state));
  },

  /** GET /api/auth/google/callback → sign in / auto-signup */
  async googleCallback(req, res) {
    const cookies = parseCookies(req);
    const code = req.query.code;
    const state = req.query.state;

    if (!code || !state || state !== cookies[OAUTH_STATE_COOKIE]) {
      return res.redirect('/?authError=google_state_mismatch');
    }
    // Burn the state cookie — append so the session cookie set below
    // survives on the same response.
    const burn = [`${OAUTH_STATE_COOKIE}=`, 'HttpOnly', 'Path=/', 'SameSite=Lax', 'Max-Age=0'];
    if (env.isProd) burn.push('Secure');
    res.append('Set-Cookie', burn.join('; '));

    try {
      const tokens = await googleAuthService.exchangeCode(String(code));
      const profile = await googleAuthService.fetchProfile(tokens.access_token);
      const user = await userService.upsertFromGoogle(profile);

      const sessionToken = jwt.sign(
        { sub: user.id, role: 'customer', email: user.email },
        env.jwtSecret,
        { algorithm: 'HS256', expiresIn: `${env.sessionDays}d` },
      );
      setSessionCookie(res, sessionToken);
      return res.redirect('/?signedIn=1');
    } catch (err) {
      console.error('[authController] Google callback failed:', err?.message);
      return res.redirect('/?authError=google_failed');
    }
  },

  /** GET /api/auth/session — storefront bootstraps the signed-in customer */
  async session(req, res, next) {
    try {
      res.json({ ok: true, data: { user: req.customer ? { name: req.customer.name, email: req.customer.email, avatarUrl: req.customer.avatarUrl } : null } });
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/auth/logout — clear the customer cookie */
  async logout(req, res) {
    clearSessionCookie(res);
    res.json({ ok: true, data: { signedOut: true } });
  },
};
