import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../lib/supabase';
import { DOMAIN_ERROR, isVerifiedMember } from '../utils/domainValidator';
import { CANCELLED, CONFIG_ERROR, callbackParams } from '../utils/oauth';

export const NATIVE_CALLBACK = 'domaingate://auth/callback';

export async function startGoogleLogin() {
  if (!supabase) throw new Error(CONFIG_ERROR);
  const web = Platform.OS === 'web';
  if (web && window.navigator.onLine === false) throw new Error('Offline');
  const redirectTo = web ? window.location.origin + '/auth/callback' : NATIVE_CALLBACK;

  if (!globalThis.crypto?.subtle?.digest || !globalThis.crypto?.getRandomValues || typeof TextEncoder === 'undefined') {
    throw new Error('Secure sign-in is unavailable.');
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  if (web) {
    window.location.assign(data.url);
    return null;
  }
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') throw new Error(CANCELLED);
  return callbackParams(result.url);
}

let lastCode;
let exchange;
export async function finishGoogleLogin({ code, error, description }) {
  if (error || description) throw new Error([error, description].join(' '));
  if (!code || typeof code !== 'string') throw new Error('Missing sign-in code.');
  if (!supabase) throw new Error(CONFIG_ERROR);
  // Both the native browser and a deep link can deliver the same one-use code.
  if (code !== lastCode) {
    lastCode = code;
    exchange = supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) throw error;
    });
  }
  await exchange;
}

export async function loadWorkspace(userId) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (user?.id !== userId || !isVerifiedMember(user)) throw new Error(DOMAIN_ERROR);
  const { data: profile, error } = await supabase.rpc('open_workspace').single();
  if (error) throw error;
  if (profile.id !== userId) throw new Error(DOMAIN_ERROR);
  return profile;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}
