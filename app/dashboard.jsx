import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { ActionButton, ErrorMessage, LoadingIndicator, PageHeading, WorkspaceScreen, ui } from '../components/WorkspaceScreen';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

function AdminSection() {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    async function readNotice() {
      try {
        const { data, error } = await supabase.from('admin_notices').select('body').eq('id', 1).maybeSingle();
        if (error) throw error;
        if (active) setNotice(data?.body || 'No admin notice is available.');
      } catch {
        if (active) setError('Could not load the admin notice. Reopen the dashboard to try again.');
      }
    }
    readNotice();
    return () => { active = false; };
  }, []);
  return <View style={ui.section}>
    <Text style={ui.eyebrow}>Admin notice</Text>
    {error ? <ErrorMessage message={error} /> : <Text style={ui.description}>{notice || 'Loading notice…'}</Text>}
  </View>;
}

export default function Dashboard() {
  const { session, profile, loading, busy, error, logout } = useAuth();
  if (loading) return <LoadingIndicator />;
  if (!session || !profile) return <Redirect href="/" />;
  return (
    <WorkspaceScreen>
      <Text style={ui.eyebrow}>Dashboard</Text>
      <PageHeading>Welcome, {profile.name}.</PageHeading>
      <View style={ui.section}>
        <Text style={ui.label}>Work email</Text><Text selectable style={ui.value}>{profile.email}</Text>
      </View>
      <View style={ui.section}>
        <Text style={ui.label}>Account role</Text>
        <View style={ui.chip}><Text style={ui.chipText}>{profile.role}</Text></View>
      </View>
      {profile.role === 'Admin' && <AdminSection key={profile.id} />}
      <View style={ui.rule} />
      <ActionButton onPress={logout} disabled={busy}>{busy ? 'Logging out…' : 'Log out'}</ActionButton>
      <ErrorMessage message={error} />
    </WorkspaceScreen>
  );
}
