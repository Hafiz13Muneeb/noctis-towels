// Input validation + sanitization helpers.
// Rules return clean values or throw ValidationError with per-field details.

import { ValidationError } from './httpError.js';

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Strip control characters, collapse whitespace, trim. */
export function sanitizeText(value) {
  if (typeof value !== 'string') return value;
  return value.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim();
}

const fail = (field, message) => {
  throw new ValidationError([{ field, message }]);
};

/**
 * Required string with length bounds. Sanitized before use.
 */
export function requireString(value, field, { min = 1, max = 200, label = field } = {}) {
  const clean = sanitizeText(value);
  if (clean === undefined || clean === null || clean === '') {
    fail(field, `${label} is required.`);
  }
  if (typeof clean !== 'string') fail(field, `${label} must be a string.`);
  if (clean.length < min) fail(field, `${label} must be at least ${min} characters.`);
  if (clean.length > max) fail(field, `${label} must be at most ${max} characters.`);
  return clean;
}

export function optionalString(value, field, { max = 200, label = field } = {}) {
  if (value === undefined || value === null || value === '') return undefined;
  const clean = sanitizeText(value);
  if (clean.length > max) fail(field, `${label} must be at most ${max} characters.`);
  return clean;
}

/**
 * Positive decimal number — returned as a Number with 2-decimal rounding.
 */
export function requirePositiveNumber(value, field, { max = 1_000_000, label = 'Price' } = {}) {
  if (value === undefined || value === null || value === '') fail(field, `${label} is required.`);
  const num = Number(value);
  if (!Number.isFinite(num)) fail(field, `${label} must be a number.`);
  if (num <= 0) fail(field, `${label} must be greater than 0.`);
  if (num > max) fail(field, `${label} must be at most ${max}.`);
  return Math.round(num * 100) / 100;
}

/**
 * URL that must be http(s) — used for Cloudinary image URLs.
 */
export function requireUrl(value, field, { max = 1_024, label = 'Image URL' } = {}) {
  const clean = sanitizeText(value);
  if (!clean) fail(field, `${label} is required.`);
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    fail(field, `${label} must be a valid URL.`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    fail(field, `${label} must be an http(s) URL.`);
  }
  if (clean.length > max) fail(field, `${label} is too long.`);
  return parsed.toString();
}

/**
 * Email — strict-enough shape check, lowercased for storage/compare.
 */
export function requireEmail(value, field, { max = 254, label = 'Email' } = {}) {
  const clean = sanitizeText(value)?.toLowerCase();
  if (!clean) fail(field, `${label} is required.`);
  if (typeof clean !== 'string' || clean.length > max || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    fail(field, `${label} must be a valid email address.`);
  }
  return clean;
}

/**
 * Optional email — must be a valid address when present, else null.
 */
export function requireEmailOptional(value, field, { max = 254, label = 'Email' } = {}) {
  if (value === undefined || value === null || value === '') return null;
  const clean = sanitizeText(value)?.toLowerCase();
  if (clean.length > max || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    fail(field, `${label} must be a valid email address.`);
  }
  return clean;
}

/**
 * Phone in international digits-only form (stored normalized for wa.me links).
 */
export function requirePhone(value, field, { label = 'Phone' } = {}) {
  const clean = sanitizeText(value);
  if (!clean) fail(field, `${label} is required.`);
  const digits = clean.replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) {
    fail(field, `${label} must contain 7–15 digits.`);
  }
  return digits;
}

/**
 * Boolean normalizer (accepts true/false/'true'/'false'/'on').
 */
export function optionalBoolean(value, field, defaultValue = undefined) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 'on') return true;
  if (value === 'false') return false;
  fail(field, 'Value must be a boolean.');
}
