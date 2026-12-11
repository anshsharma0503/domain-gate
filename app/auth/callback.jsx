import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadingIndicator } from '../../components/WorkspaceScreen';
import { useAuth } from '../../context/AuthContext';
import { finishGoogleLogin } from '../../services/authService';
import { callbackParams, readableError } from '../../utils/oauth';

export default function Callback() {
  const { code, error, error_description: description } = useLocalSearchParams();
  const { setError } = useAuth();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    async function finish() {
      try {
        let params = { code, error, description };
        if (Platform.OS === 'web') params = callbackParams(window.location.href);
        else if (!code && !error && !description) {
          const url = await Linking.getInitialURL();
          if (url) params = callbackParams(url);
        }
        await finishGoogleLogin(params);
      } catch (problem) {
        if (active) setError(readableError(problem));
      } finally {
        if (active) router.replace('/');
      }
    }
    finish();
    return () => { active = false; };
  }, [code, error, description, router, setError]);

  return <LoadingIndicator>Finishing Google sign-in…</LoadingIndicator>;
}
