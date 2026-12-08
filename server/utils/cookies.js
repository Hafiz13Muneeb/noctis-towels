// Cookie helpers — tiny dependency-free utilities.
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'noctis_session';
export const OAUTH_STATE_COOKIE = 'noctis_oauth_state';

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function setSessionCookie(res, token) {
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${env.sessionDays * 24 * 60 * 60}`,
  ];
  if (env.isProd) attrs.push('Secure');
  // append (not setHeader) so we never clobber another cookie set on
  // the same response (e.g. burning the OAuth state cookie during login).
  res.append('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res) {
  const attrs = [`${SESSION_COOKIE}=`, 'HttpOnly', 'Path=/', 'SameSite=Lax', 'Max-Age=0'];
  if (env.isProd) attrs.push('Secure');
  res.append('Set-Cookie', attrs.join('; '));
}

export function randomState() {
  return crypto.randomBytes(16).toString('hex');
}
