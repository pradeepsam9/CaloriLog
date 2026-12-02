import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

import { AppDataProvider, useAppData } from '../context/AppDataContext';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <AppDataProvider>
      <StatusBar style="dark" />
      <RootGate />
    </AppDataProvider>
  );
}

function RootGate() {
  const { ready, error } = useAppData();

  if (!ready) {
    return (
      <View style={styles.loading}>
        <Text style={styles.brand}>CaloriLog</Text>
        <Text style={styles.loadingText}>Loading your log…</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loading: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  brand: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 16,
  },
  errorBanner: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
});
