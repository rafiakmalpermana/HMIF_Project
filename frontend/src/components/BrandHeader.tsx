import { Image, StyleSheet, Text, View } from 'react-native';

import { ELEVARE_LOGO_BASE64, HMIF_LOGO_BASE64 } from '../brandLogos';
import { colors } from '../theme';

const isDataUri = (value: string) => value.trim().startsWith('data:image/');

export default function BrandHeader({
  variant = 'auth',
}: {
  variant?: 'auth' | 'compact';
}) {
  const hasHmif = isDataUri(HMIF_LOGO_BASE64);
  const hasElevare = isDataUri(ELEVARE_LOGO_BASE64);

  if (variant === 'compact') {
    return (
      <View style={styles.compactRow}>
        <View style={styles.compactLogoGroup}>
          {hasHmif ? (
            <Image source={{ uri: HMIF_LOGO_BASE64 }} style={styles.hmifImgCompact} resizeMode="contain" />
          ) : (
            <Text style={styles.fallbackHmifCompact}>HMIF</Text>
          )}

          <View style={styles.dividerCompact} />

          {hasElevare ? (
            <Image source={{ uri: ELEVARE_LOGO_BASE64 }} style={styles.elevareImgCompact} resizeMode="contain" />
          ) : (
            <Text style={styles.fallbackElevareCompact}>EA</Text>
          )}
        </View>

        <Text style={styles.compactTitle} numberOfLines={1}>
          PlanHim
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.authWrap}>
      <View style={styles.authLogoRow}>
        {hasHmif ? (
          <Image source={{ uri: HMIF_LOGO_BASE64 }} style={styles.hmifImgAuth} resizeMode="contain" />
        ) : (
          <Text style={styles.fallbackHmifAuth}>HMIF</Text>
        )}

        <View style={styles.dividerAuth} />

        {hasElevare ? (
          <Image source={{ uri: ELEVARE_LOGO_BASE64 }} style={styles.elevareImgAuth} resizeMode="contain" />
        ) : (
          <Text style={styles.fallbackElevareAuth}>Elevare Adhvara</Text>
        )}
      </View>

      <Text style={styles.authBrand}>PlanHim</Text>
      <Text style={styles.authSub}>Perencana Program Kerja Himpunan</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  authWrap: {
    alignItems: 'center',
    marginBottom: 24,
  },
  authLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 14,
  },
  hmifImgAuth: {
    width: 68,
    height: 68,
  },
  dividerAuth: {
    width: 1.5,
    height: 46,
    backgroundColor: colors.gold,
    opacity: 0.9,
  },
  elevareImgAuth: {
    width: 190,
    height: 68,
  },
  fallbackHmifAuth: {
    color: colors.gold,
    fontWeight: '800',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  fallbackElevareAuth: {
    color: colors.textLight,
    fontWeight: '800',
    fontSize: 15,
  },
  authBrand: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textLight,
    letterSpacing: 0.5,
  },
  authSub: {
    color: colors.textCream,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.3,
  },

  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  compactLogoGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hmifImgCompact: {
    width: 40,
    height: 40,
  },
  dividerCompact: {
    width: 1,
    height: 28,
    backgroundColor: colors.gold,
    opacity: 0.85,
  },
  elevareImgCompact: {
    width: 112,
    height: 40,
  },
  fallbackHmifCompact: {
    color: colors.gold,
    fontWeight: '800',
    fontSize: 11,
  },
  fallbackElevareCompact: {
    color: colors.textLight,
    fontWeight: '800',
    fontSize: 11,
  },
  compactTitle: {
    color: colors.textLight,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
    flexShrink: 1,
  },
});