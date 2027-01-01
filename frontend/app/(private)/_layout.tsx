import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from '../../src/api';
import { syncReminders } from '../../src/notifications';
import { colors } from '../../src/theme';

// Hook ini tidak tersedia di web.
const useNotificationResponse =
  Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

export default function PrivateLayout() {
  const response = useNotificationResponse();

  useEffect(() => {
    api.tasks().then(syncReminders, () => {});
  }, []);

  // Ketuk notifikasi -> buka detail tugas.
  useEffect(() => {
    const taskId = response?.notification.request.content.data?.taskId;
    if (typeof taskId === 'number') {
      router.push({ pathname: '/task/[id]', params: { id: String(taskId) } });
      Notifications.clearLastNotificationResponse();
    }
  }, [response]);

  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerTitleStyle: { color: colors.text } }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="create" options={{ title: 'Tugas Baru' }} />
      <Stack.Screen name="task/[id]" options={{ title: 'Detail Tugas' }} />
      <Stack.Screen name="task/edit/[id]" options={{ title: 'Edit Tugas' }} />
    </Stack>
  );
}
