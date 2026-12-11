import Storage from 'expo-sqlite/kv-store';
import { digest, getRandomValues } from 'expo-crypto';

// Supply the Web Crypto operations Supabase needs for S256 PKCE on Hermes.
globalThis.crypto ??= {};
globalThis.crypto.getRandomValues ??= getRandomValues;
globalThis.crypto.subtle ??= { digest };

export default Storage;
