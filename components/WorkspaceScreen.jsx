import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const colors = {
  paper: '#faf9f6', ink: '#242135', muted: '#615e70', violet: '#6551a5',
  line: '#dedce4', soft: '#efebf7', white: '#ffffff', error: '#8f3847',
};

function GateMark() {
  return (
    <View accessible={false} style={styles.mark}>
      <View style={styles.arch}><View style={styles.innerArch} /></View>
    </View>
  );
}

export function WorkspaceScreen({ children }) {
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.page, { paddingHorizontal: wide ? 48 : 22 }]}>
          <View style={styles.header}>
            <View style={styles.brand}><GateMark /><Text style={styles.wordmark}>DomainGate</Text></View>
            <Text style={styles.workspace}>HB+ Workspace</Text>
          </View>
          <View style={[styles.main, wide ? styles.spread : styles.stacked]}>
            <View style={wide ? styles.formColumn : styles.mobileForm}>
              <View style={styles.form}>{children}</View>
            </View>
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
              style={[styles.picture, wide ? styles.tallPicture : styles.shortPicture]}>
              <Image source={require('../assets/doorway.jpg')} resizeMode="cover" style={styles.artwork} />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ActionButton({ children, onPress, disabled, google = false }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={({ pressed, hovered }) => [styles.button, google && styles.googleButton,
        (hovered || pressed) && styles.buttonHover, focused && styles.buttonFocus, disabled && styles.disabled]}>
      {disabled ? <ActivityIndicator size="small" color={google ? colors.violet : colors.white} /> :
        google && <Image source={require('../assets/google-g.png')} style={styles.googleIcon} />}
      <Text style={[styles.buttonText, google && styles.googleText]}>{children}</Text>
    </Pressable>
  );
}

export function PageHeading({ children }) {
  const { width } = useWindowDimensions();
  return <Text accessibilityRole="header" style={[styles.title, width < 820 && styles.smallTitle]}>{children}</Text>;
}

export function LoadingIndicator({ children = 'Checking your session…' }) {
  return (
    <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={children}>
      <ActivityIndicator color={colors.violet} />
      <Text style={ui.description}>{children}</Text>
    </View>
  );
}

export function ErrorMessage({ message }) {
  return message ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{message}</Text> : null;
}

export const ui = StyleSheet.create({
  eyebrow: { color: colors.violet, textTransform: 'uppercase', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  description: { color: colors.muted, fontSize: 16, lineHeight: 25 },
  rule: { height: 1, backgroundColor: colors.line, marginVertical: 5 },
  section: { gap: 8 },
  label: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  value: { color: colors.ink, fontSize: 17, lineHeight: 24, fontWeight: '500' },
  chip: { alignSelf: 'flex-start', backgroundColor: colors.soft, borderRadius: 7, paddingVertical: 6, paddingHorizontal: 12 },
  chipText: { color: '#58428d', fontSize: 14, fontWeight: '600' },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { flexGrow: 1 },
  page: { width: '100%', maxWidth: 1376, flexGrow: 1, alignSelf: 'center' },
  header: { minHeight: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  wordmark: { color: colors.ink, fontWeight: '700', fontSize: 23, letterSpacing: -1.2 },
  mark: { width: 34, height: 34, backgroundColor: colors.violet, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  arch: { width: 18, height: 21, borderWidth: 2, borderBottomWidth: 0, borderColor: colors.white, borderTopLeftRadius: 11, borderTopRightRadius: 11, alignItems: 'center', justifyContent: 'flex-end' },
  innerArch: { width: 8, height: 14, borderWidth: 1.5, borderBottomWidth: 0, borderColor: colors.white, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  workspace: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  main: { width: '100%', maxWidth: 1170, alignSelf: 'center', flexGrow: 1 },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 46, paddingVertical: 40 },
  stacked: { paddingTop: 28, paddingBottom: 32, gap: 30 },
  formColumn: { flex: 1, alignItems: 'center' },
  mobileForm: { width: '100%', alignItems: 'center' },
  form: { width: '100%', maxWidth: 408, gap: 21 },
  picture: { overflow: 'hidden', backgroundColor: '#c5b7df', borderRadius: 18 },
  artwork: { width: '100%', height: '100%' },
  title: { color: colors.ink, fontSize: 52, lineHeight: 56, fontWeight: '600', letterSpacing: -2.5 },
  smallTitle: { fontSize: 40, lineHeight: 44, letterSpacing: -1.8 },
  tallPicture: { flex: 1.06, aspectRatio: 0.92, maxHeight: 630 },
  shortPicture: { height: 170, width: '100%', maxWidth: 408, alignSelf: 'center' },
  button: { backgroundColor: colors.ink, borderWidth: 1, borderColor: colors.ink, minHeight: 53, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', paddingHorizontal: 14, gap: 12 },
  googleButton: { backgroundColor: colors.white, borderColor: '#9994a5' },
  googleIcon: { width: 21, height: 21 },
  buttonText: { fontSize: 16, fontWeight: '600', color: colors.white, fontFamily: Platform.OS === 'android' ? 'Roboto' : undefined },
  googleText: { color: colors.ink },
  buttonHover: { opacity: 0.84 },
  buttonFocus: { borderWidth: 2, borderColor: colors.violet },
  disabled: { opacity: 0.66 },
  loading: { flex: 1, minHeight: 240, padding: 24, gap: 12, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  error: { color: colors.error, backgroundColor: '#faebed', padding: 12, borderRadius: 8, fontSize: 14, lineHeight: 21 },
});
