import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';
import { showAlert } from './dialog';
import type { PickedPhoto } from './types';

const MAX_BYTES = 5 * 1024 * 1024;

export async function pickPhoto(source: 'camera' | 'gallery'): Promise<PickedPhoto | null> {
  const label = source === 'camera' ? 'kamera' : 'galeri';
  try {
    if (Platform.OS !== 'web') {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(`Izin ${label} ditolak`, `Aktifkan izin ${label} di Pengaturan untuk melampirkan foto.`, [
          { text: 'Nanti' },
          { text: 'Buka Pengaturan', onPress: () => void Linking.openSettings() },
        ]);
        return null;
      }
    }

    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return null;

    const asset = result.assets[0];
    const mimeType =
      asset.mimeType ??
      (asset.uri.startsWith('data:image/png') || /\.png$/i.test(asset.uri) ? 'image/png' : 'image/jpeg');

    if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') {
      showAlert('Format tidak didukung', 'Pilih foto berformat JPG atau PNG.');
      return null;
    }
    if (asset.fileSize && asset.fileSize > MAX_BYTES) {
      showAlert('Foto terlalu besar', 'Ukuran foto maksimal 5 MB.');
      return null;
    }

    const ext = mimeType === 'image/png' ? 'png' : 'jpg';
    return { uri: asset.uri, name: `tugas-${Date.now()}.${ext}`, mimeType };
  } catch (error) {
    console.warn(error);
    showAlert('Gagal', `Tidak dapat membuka ${label} di perangkat ini.`);
    return null;
  }
}