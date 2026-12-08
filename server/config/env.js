// Centralized environment config — fails fast on missing secrets.
import 'dotenv/config';

function required(key) {
  const value = process.env[key];
  if (!value || value.trim() === '') {
    throw new Error(`[config] Missing required environment variable: ${key}`);
  }
  return value.trim();
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number.parseInt(process.env.PORT || '3000', 10),

  // Neon PostgreSQL
  databaseUrl: required('DATABASE_URL'),

  // Admin auth
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPasswordHash: required('ADMIN_PASSWORD_HASH'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',

  // WhatsApp order flow (international digits only, no "+")
  whatsappNumber: required('WHATSAPP_NUMBER').replace(/\D/g, ''),

  // Cloudinary
  cloudinary: {
    cloudName: required('CLOUDINARY_CLOUD_NAME'),
    apiKey: required('CLOUDINARY_API_KEY'),
    apiSecret: required('CLOUDINARY_API_SECRET'),
  },

  // Google OAuth (customer sign-in). Blank = feature disabled gracefully.
  google: {
    clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
    clientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    callbackUrl: (process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/auth/google/callback').trim(),
  },

  // Customer session cookie lifetime (days)
  sessionDays: Number.parseInt(process.env.SESSION_DAYS || '7', 10),

  // Comma-separated allow-list, e.g. "https://noctis.store,https://www.noctis.store"
  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
