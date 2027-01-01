import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { User } from './types';

const KEY = 'planhim.session';
const isWeb = Platform.OS === 'web';

export interface Session {
  token: string;
  user: User;
}

export async function saveSession(session: Session): Promise<void> {
  const value = JSON.stringify(session);
  if (isWeb) await AsyncStorage.setItem(KEY, value);
  else await SecureStore.setItemAsync(KEY, value);
}

export async function loadSession(): Promise<Session | null> {
  try {
    const value = isWeb ? await AsyncStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    return value ? (JSON.parse(value) as Session) : null;
  } catch {
    return null; // data rusak atau tidak bisa didekripsi: anggap belum login
  }
}

export async function clearSession(): Promise<void> {
  if (isWeb) await AsyncStorage.removeItem(KEY);
  else await SecureStore.deleteItemAsync(KEY);
}
