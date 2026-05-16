/**
 * App Store Guideline 3.1.2 — same URLs as App Store Connect (Privacy Policy URL, Terms of Use).
 * Set in `.env` before shipping: EXPO_PUBLIC_TERMS_URL, EXPO_PUBLIC_PRIVACY_POLICY_URL
 */
export const TERMS_OF_USE_URL = (process.env.EXPO_PUBLIC_TERMS_URL ?? '').trim();
export const PRIVACY_POLICY_URL = (process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? '').trim();
