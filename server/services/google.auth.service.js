// Google OAuth 2.0 (authorization-code flow) — dependency-free via fetch.
import { env } from '../config/env.js';

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/userinfo';

export const googleAuthService = {
  isConfigured() {
    return Boolean(env.google.clientId && env.google.clientSecret);
  },

  buildConsentUrl(state) {
    const params = new URLSearchParams({
      client_id: env.google.clientId,
      redirect_uri: env.google.callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'online',
      prompt: 'select_account',
    });
    return `${AUTH_ENDPOINT}?${params.toString()}`;
  },

  /** Exchange the authorization code for tokens. */
  async exchangeCode(code) {
    const res = await fetch(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.google.clientId,
        client_secret: env.google.clientSecret,
        redirect_uri: env.google.callbackUrl,
        grant_type: 'authorization_code',
      }),
    });
    if (!res.ok) {
      throw new Error(`Google token exchange failed (${res.status})`);
    }
    return res.json();
  },

  /** Fetch the Google profile for the given access token. */
  async fetchProfile(accessToken) {
    const res = await fetch(USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new Error(`Google userinfo failed (${res.status})`);
    }
    const data = await res.json();
    if (!data.sub || !data.email) {
      throw new Error('Google profile incomplete');
    }
    return {
      googleId: data.sub,
      email: String(data.email).toLowerCase(),
      name: data.name || data.email.split('@')[0],
      avatarUrl: data.picture || null,
    };
  },
};
