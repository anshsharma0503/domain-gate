import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../context/AuthContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="index" options={{ title: 'Sign in · DomainGate' }} />
        <Stack.Screen name="dashboard" options={{ title: 'Dashboard · DomainGate' }} />
        <Stack.Screen name="auth/callback" options={{ title: 'Signing in · DomainGate' }} />
      </Stack>
    </AuthProvider>
  );
}
