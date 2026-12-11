import { createClient, processLock } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import storage from './sessionStorage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && /^https?:\/\//.test(url) && key
  ? createClient(url, key, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        ...(Platform.OS !== 'web' && { storage, lock: processLock }),
      },
    })
  : null;
