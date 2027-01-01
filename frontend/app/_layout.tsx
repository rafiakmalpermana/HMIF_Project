import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import { HMIF_LOGO_BASE64 } from '../src/brandLogos';
import { ui } from '../src/components/ui';
import { store } from '../src/store';
import { restoreSession } from '../src/store/authSlice';
import { useAppDispatch, useAppSelector } from '../src/store/hooks';
import { colors } from '../src/theme';

function RootNavigator() {
  const dispatch = useAppDispatch();
  const { ready, token } = useAppSelector((state) => state.auth);

  useEffect(() => {
    void dispatch(restoreSession());
  }, [dispatch]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const doc = (globalThis as { document?: any }).document;
    if (!doc) return;

    doc.title = 'PlanHim';
    const existingIcons = doc.querySelectorAll("link[rel*='icon']");
    existingIcons.forEach((node: { remove: () => void }) => node.remove());

    const link = doc.createElement('link');
    link.rel = 'icon';
    link.type = 'image/png';
    link.href = HMIF_LOGO_BASE64;
    doc.head.appendChild(link);
  }, []);

  if (!ready) {
    return (
      <View style={[ui.screen, ui.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!token}>
        <Stack.Screen name="(private)" />
      </Stack.Protected>
      <Stack.Protected guard={!token}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </SafeAreaProvider>
    </Provider>
  );
}