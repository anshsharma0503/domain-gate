import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { ActionButton, ErrorMessage, LoadingIndicator, PageHeading, WorkspaceScreen, ui } from '../components/WorkspaceScreen';
import { useAuth } from '../context/AuthContext';
import { ALLOWED_DOMAIN } from '../utils/domainValidator';

export default function Login() {
  const { profile, loading, busy, error, login } = useAuth();
  if (loading) return <LoadingIndicator />;
  if (profile) return <Redirect href="/dashboard" />;
  return (
    <WorkspaceScreen>
      <Text style={ui.eyebrow}>Member sign-in</Text>
      <PageHeading>Welcome to your workspace.</PageHeading>
      <Text style={ui.description}>Use your official Google account to sign in to HB+.</Text>
      <ActionButton google disabled={busy} onPress={login}>{busy ? 'Signing in…' : 'Login with Google'}</ActionButton>
      <ErrorMessage message={error} />
      <View style={ui.rule} />
      <View style={ui.section}>
        <Text style={ui.label}>Allowed email domain</Text>
        <View style={ui.chip}><Text style={ui.chipText}>@{ALLOWED_DOMAIN}</Text></View>
      </View>
    </WorkspaceScreen>
  );
}
