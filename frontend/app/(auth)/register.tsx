import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MorphButton, MotionFadeSlide, MotionListItem } from '../../components/motion';
import type { MorphButtonState } from '../../components/motion';
import { MOTION_DURATION, useSafeTimeout } from '../../constants/motion';
import { api, errorMessage } from '../../src/api';
import BrandHeader from '../../src/components/BrandHeader';
import { ErrorBox, Field } from '../../src/components/ui';
import { showAlert } from '../../src/dialog';
import { colors, gradients } from '../../src/theme';

const HIGHLIGHTS = [
  'Satu akun untuk seluruh agenda kepengurusan',
  'Sinkronisasi kategori & tugas Web dan Android',
  'Pengingat deadline dan lampiran dokumentasi',
];

export default function RegisterScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [form, setForm] = useState({ name: '', nim: '', email: '', password: '' });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitState, setSubmitState] = useState<MorphButtonState>('idle');
  const { schedule } = useSafeTimeout();

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errorMsg) setErrorMsg(null);
  };

  const flashError = (message: string) => {
    setErrorMsg(message);
    setSubmitState('error');
    schedule(() => setSubmitState('idle'), 900);
  };

  const submit = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      flashError('Nama lengkap dan email wajib diisi.');
      return;
    }
    if (form.password.length < 6) {
      flashError('Password minimal 6 karakter.');
      return;
    }

    setErrorMsg(null);
    setSubmitState('loading');
    try {
      await api.register({ ...form, email: form.email.trim() });
      setSubmitState('success');
      schedule(() => {
        showAlert('Pendaftaran Berhasil', 'Akun berhasil dibuat. Silakan masuk.');
        router.replace({ pathname: '/login', params: { email: form.email.trim() } });
      }, MOTION_DURATION.successHold);
    } catch (error) {
      flashError(errorMessage(error));
    }
  };

  const formCard = (
    <MotionFadeSlide variant="card" style={styles.cardWrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Daftar Akun</Text>
        <Text style={styles.cardSub}>Buat akun pengurus himpunan.</Text>

        {errorMsg ? <ErrorBox message={errorMsg} /> : null}

        <Field
          label="Nama Lengkap"
          placeholder="Masukkan nama lengkap"
          value={form.name}
          onChangeText={set('name')}
          maxLength={100}
        />
        <Field label="NIM (Opsional)" placeholder="Masukkan NIM" value={form.nim} onChangeText={set('nim')} maxLength={20} />
        <Field
          label="Email"
          placeholder="nama@email.com"
          value={form.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          keyboardType="email-address"
          maxLength={100}
        />
        <Field
          label="Password"
          placeholder="Minimal 6 karakter"
          value={form.password}
          onChangeText={set('password')}
          secureTextEntry
          onSubmitEditing={() => void submit()}
        />

        <View style={styles.btnWrap}>
          <MorphButton
            label="Daftar"
            loadingLabel="Mendaftar..."
            successLabel="Akun Dibuat!"
            errorLabel="Coba Lagi"
            state={submitState}
            backgroundColor={colors.crimson}
            successColor="#2F6F4E"
            errorColor={colors.danger}
            textColor={colors.textLight}
            onPress={() => void submit()}
          />
        </View>

        <Link href="/login" replace style={styles.link}>
          Sudah punya akun? Masuk
        </Link>
      </View>
    </MotionFadeSlide>
  );

  if (isDesktop) {
    return (
      <View style={styles.splitRoot}>
        <StatusBar style="light" />

        <LinearGradient
          colors={gradients.auth}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.leftPanel}
        >
          <View style={styles.leftInner}>
            <MotionFadeSlide variant="section">
              <BrandHeader variant="auth" />
              <Text style={styles.tagline}>Manajemen Program Kerja HMIF • Kabinet Elevare Adhvara</Text>
            </MotionFadeSlide>

            <View style={styles.highlightBox}>
              {HIGHLIGHTS.map((item, idx) => (
                <MotionListItem key={item} index={idx} staggerStepMs={45} disableExit>
                  <View style={styles.highlightRow}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.gold} />
                    <Text style={styles.highlightText}>{item}</Text>
                  </View>
                </MotionListItem>
              ))}
            </View>
          </View>
        </LinearGradient>

        <View style={styles.rightPanel}>
          <ScrollView contentContainerStyle={styles.rightContent} keyboardShouldPersistTaps="handled">
            {formCard}
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <LinearGradient colors={gradients.auth} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.mobileContent} keyboardShouldPersistTaps="handled">
            <MotionFadeSlide variant="section">
              <BrandHeader variant="auth" />
            </MotionFadeSlide>
            {formCard}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  splitRoot: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.bg,
  },
  leftPanel: {
    flex: 0.46,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 36,
    borderRightWidth: 2,
    borderRightColor: colors.gold,
  },
  leftInner: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  tagline: {
    color: colors.textCream,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: -12,
    marginBottom: 24,
  },
  highlightBox: {
    width: '100%',
    backgroundColor: 'rgba(14, 33, 61, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(169, 134, 67, 0.5)',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  highlightText: {
    color: colors.textLight,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  rightPanel: {
    flex: 0.54,
    backgroundColor: colors.bg,
  },
  rightContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },

  gradient: { flex: 1 },
  flex: { flex: 1 },
  mobileContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  cardWrap: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.navy,
  },
  cardSub: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
    marginBottom: 20,
  },
  btnWrap: {
    marginTop: 6,
  },
  link: {
    color: colors.navy,
    textAlign: 'center',
    marginTop: 18,
    fontWeight: '700',
  },
});
