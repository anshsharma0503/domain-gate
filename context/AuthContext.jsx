import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { finishGoogleLogin, loadWorkspace, signOut, startGoogleLogin } from '../services/authService';
import { DOMAIN_ERROR } from '../utils/domainValidator';
import { CANCELLED, readableError } from '../utils/oauth';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(!!supabase);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const actionPending = useRef(false);

  useEffect(() => {
    if (!supabase) return;
    let generation = 0;
    let expiryTimer;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      const current = ++generation;
      clearTimeout(expiryTimer);
      setSession(next);
      setProfile(null);
      setLoading(!!next);
      if (!next) return;

      // Leave the auth event callback before making another Supabase request.
      setTimeout(async () => {
        if (current !== generation) return;
        try {
          const member = await loadWorkspace(next.user.id);
          if (current !== generation) return;
          const remaining = next.expires_at * 1000 - Date.now();
          if (remaining <= 0) throw new Error('Expired session');
          setProfile(member);
          setError('');
          expiryTimer = setTimeout(() => {
            setProfile(null);
            setError('Your session expired. Please sign in again.');
          }, remaining);
        } catch (problem) {
          if (current !== generation) return;
          const message = readableError(problem);
          setError(message);
          if (message === DOMAIN_ERROR) await signOut().catch(() => {});
        } finally {
          if (current === generation) setLoading(false);
        }
      }, 0);
    });

    let foreground;
    if (Platform.OS !== 'web') {
      const refresh = (state) => state === 'active'
        ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
      refresh(AppState.currentState);
      foreground = AppState.addEventListener('change', refresh);
    }
    return () => {
      generation++;
      clearTimeout(expiryTimer);
      subscription.unsubscribe();
      foreground?.remove();
      if (Platform.OS !== 'web') supabase.auth.stopAutoRefresh();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    function onReturn(event) {
      if (event.persisted && actionPending.current) {
        actionPending.current = false;
        setBusy(false);
        setError(CANCELLED);
      }
    }
    window.addEventListener('pageshow', onReturn);
    return () => window.removeEventListener('pageshow', onReturn);
  }, []);

  async function login() {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    setError('');
    let leavingPage = false;
    try {
      const callback = await startGoogleLogin();
      if (callback) await finishGoogleLogin(callback);
      else leavingPage = true;
    } catch (problem) {
      setError(readableError(problem));
    } finally {
      if (!leavingPage) {
        actionPending.current = false;
        setBusy(false);
      }
    }
  }

  async function logout() {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    setError('');
    try {
      await signOut();
    } catch {
      setError('Could not log out. Check your connection and try again.');
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }

  return <AuthContext.Provider value={{ session, profile, loading, busy, error, setError, login, logout }}>
    {children}
  </AuthContext.Provider>;
}
