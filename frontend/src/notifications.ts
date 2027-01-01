import * as Notifications from 'expo-notifications';
import { Alert, Linking, Platform } from 'react-native';
import { fromApiDate } from './date';
import { showAlert } from './dialog';
import type { Task } from './types';

const CHANNEL_ID = 'deadline';
const PREFIX = 'planhim-task-';
const identifierFor = (taskId: number) => `${PREFIX}${taskId}`;
const isWeb = Platform.OS === 'web';

if (!isWeb) {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (error) {
    console.warn('Notification handler tidak tersedia:', error);
  }
}

async function ensureChannel(): Promise<boolean> {
  if (isWeb) return false;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Pengingat Deadline',
      importance: Notifications.AndroidImportance.HIGH,
    });
    return true;
  } catch (error) {
    console.warn('Gagal membuat notification channel:', error);
    return false;
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (isWeb) {
    showAlert(
      'Notifikasi Web',
      'Pengingat lokal hanya berbunyi di HP Android/iOS. Waktu pengingat tetap bisa disimpan ke database.'
    );
    return true;
  }

  try {
    await ensureChannel();
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (permission.granted) return true;

    Alert.alert(
      'Izin notifikasi ditolak',
      'Pengingat tidak dapat dijadwalkan. Aktifkan notifikasi lewat Pengaturan jika ingin memakainya.',
      [{ text: 'Nanti' }, { text: 'Buka Pengaturan', onPress: () => void Linking.openSettings() }]
    );
    return false;
  } catch (error) {
    console.warn(error);
    showAlert('Notifikasi tidak tersedia', 'Perangkat atau Expo Go ini tidak mendukung. Gunakan development build.');
    return false;
  }
}

export async function cancelReminder(taskId: number): Promise<void> {
  if (isWeb) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifierFor(taskId));
  } catch (error) {
    console.warn('Gagal membatalkan pengingat:', error);
  }
}

export async function cancelAllReminders(): Promise<void> {
  if (isWeb) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('Gagal membatalkan pengingat:', error);
  }
}

const needsReminder = (task: Task) =>
  !!task.reminder_at && task.status !== 'done' && fromApiDate(task.reminder_at).getTime() > Date.now();

export async function applyReminder(task: Task): Promise<boolean> {
  if (isWeb) return true;
  await cancelReminder(task.id);
  if (!needsReminder(task)) return true;
  try {
    const hasChannel = await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: identifierFor(task.id),
      content: {
        title: `Pengingat: ${task.title}`,
        body: `${task.category_name} • deadline ${task.deadline.slice(0, 16)}`,
        data: { taskId: task.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fromApiDate(task.reminder_at!),
        ...(hasChannel ? { channelId: CHANNEL_ID } : {}),
      },
    });
    return true;
  } catch (error) {
    console.warn('Gagal menjadwalkan pengingat:', error);
    return false;
  }
}

export async function isReminderScheduled(taskId: number): Promise<boolean> {
  if (isWeb) return false;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.some((item) => item.identifier === identifierFor(taskId));
  } catch {
    return false;
  }
}

export async function syncReminders(tasks: Task[]): Promise<void> {
  if (isWeb) return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const task of tasks.filter(needsReminder)) await applyReminder(task);
  } catch (error) {
    console.warn('Gagal sinkronisasi pengingat:', error);
  }
}