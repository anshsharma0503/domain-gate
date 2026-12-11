import { DOMAIN_ERROR } from './domainValidator.js';

export const CANCELLED = 'Google sign-in was cancelled. You can try again.';
export const CONFIG_ERROR = 'Google sign-in is not configured. Check the Supabase settings for this app.';
const FAILED = 'Sign-in could not be completed. Please try again.';

export function readableError(error) {
  const message = String(error?.message || '');
  if (message.includes(DOMAIN_ERROR)) return DOMAIN_ERROR;
  if (message === CONFIG_ERROR) return CONFIG_ERROR;
  if (/cancel|access_denied|user denied/i.test(message)) return CANCELLED;
  if (/network|fetch|offline|timeout|connection/i.test(message)) {
    return 'Could not connect. Check your internet connection and try again.';
  }
  return FAILED;
}

export function callbackParams(url) {
  const parsed = new URL(url);
  const fragment = new URLSearchParams(parsed.hash.slice(1));
  const read = (key) => parsed.searchParams.get(key) || fragment.get(key) || '';
  return { code: read('code'), error: read('error'), description: read('error_description') };
}
