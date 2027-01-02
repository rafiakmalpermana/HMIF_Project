import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps, type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { SPRING_SNAPPY, useMotionConfig } from '../../constants/motion';
import { ELEVARE_LOGO_BASE64, HMIF_LOGO_BASE64 } from '../brandLogos';
import { colors, gradients } from '../theme';
import type { CategoryType } from '../types';
import BrandHeader from './BrandHeader';

export type NavKey = 'all' | CategoryType;

type IconName = ComponentProps<typeof Ionicons>['name'];

interface NavItem {
  key: NavKey;
  label: string;
  shortLabel: string;
  icon: IconName;
  activeIcon: IconName;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'all', label: 'Dashboard', shortLabel: 'Home', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'departemen', label: 'Departemen', shortLabel: 'Dept', icon: 'business-outline', activeIcon: 'business' },
  { key: 'divisi', label: 'Divisi', shortLabel: 'Divisi', icon: 'people-outline', activeIcon: 'people' },
  {
    key: 'program_kerja',
    label: 'Program Kerja',
    shortLabel: 'Proker',
    icon: 'briefcase-outline',
    activeIcon: 'briefcase',
  },
  {
    key: 'timeline_proker',
    label: 'Timeline Proker',
    shortLabel: 'Timeline',
    icon: 'calendar-outline',
    activeIcon: 'calendar',
  },
];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const WEB_NO_OUTLINE =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0, boxShadow: 'none' } as unknown as TextStyle)
    : null;
const WEB_SEARCH_RING_DESKTOP =
  Platform.OS === 'web'
    ? ({
        boxShadow: '0 0 0 3px rgba(169, 134, 67, 0.24)',
        transition: 'border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
      } as unknown as ViewStyle)
    : null;
const WEB_SEARCH_RING_IDLE =
  Platform.OS === 'web'
    ? ({
        transition: 'border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease',
      } as unknown as ViewStyle)
    : null;
const WEB_SEARCH_RING_MOBILE =
  Platform.OS === 'web'
    ? ({
        boxShadow: '0 0 0 3px rgba(246, 236, 216, 0.38)',
        transition: 'border-color 160ms ease, box-shadow 160ms ease',
      } as unknown as ViewStyle)
    : null;

const isDataUri = (value: string) => value.trim().startsWith('data:image/');

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function AppLayout({
  activeNav,
  onSelectNav,
  title,
  subtitle,
  search,
  onChangeSearch,
  userName,
  userNim,
  onManageCategories,
  onCreateTask,
  onLogout,
  children,
}: {
  activeNav: NavKey;
  onSelectNav: (nav: NavKey) => void;
  title: string;
  subtitle?: string;
  search: string;
  onChangeSearch: (value: string) => void;
  userName: string;
  userNim?: string | null;
  onManageCategories: () => void;
  onCreateTask: () => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const isCompactDesktop = width >= 768 && width < 1120;
  const { reducedMotion } = useMotionConfig();

  const searchInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const ctaScale = useSharedValue(1);
  const ctaOpacity = useSharedValue(1);
  const ctaAnimStyle = useAnimatedStyle(() => ({
    opacity: ctaOpacity.value,
    transform: [{ scale: ctaScale.value }],
  }));

  const onCtaIn = () => {
    ctaOpacity.value = withTiming(0.86, { duration: 80 });
    ctaScale.value = reducedMotion ? withTiming(0.97, { duration: 80 }) : withSpring(0.94, SPRING_SNAPPY);
  };
  const onCtaOut = () => {
    ctaOpacity.value = withTiming(1, { duration: 110 });
    ctaScale.value = reducedMotion ? withTiming(1, { duration: 80 }) : withSpring(1, SPRING_SNAPPY);
  };

  // Shortcut keyboard di Web: Ctrl+K / '/' untuk fokus search, Escape untuk bersihkan / lepas fokus
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target?.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (event.key === '/' && !isEditable) {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (event.key === 'Escape' && isSearchFocused) {
        event.preventDefault();
        if (search.length > 0) {
          onChangeSearch('');
        } else {
          searchInputRef.current?.blur();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchFocused, search, onChangeSearch]);

  const handleClearSearch = () => {
    onChangeSearch('');
    searchInputRef.current?.focus();
  };

  const hasHmif = isDataUri(HMIF_LOGO_BASE64);
  const hasElevare = isDataUri(ELEVARE_LOGO_BASE64);

  if (isDesktop) {
    return (
      <View style={styles.desktopRoot}>
        <StatusBar style="dark" />

        <View style={[styles.sidebar, isCompactDesktop && styles.sidebarCompact]}>
          <View style={styles.sidebarBrand}>
            <View style={styles.sidebarLogoRow}>
              {hasHmif ? (
                <Image source={{ uri: HMIF_LOGO_BASE64 }} style={styles.sidebarHmif} resizeMode="contain" />
              ) : (
                <Text style={styles.sidebarFallbackGold}>HMIF</Text>
              )}
              <View style={styles.sidebarLogoDivider} />
              {hasElevare ? (
                <Image source={{ uri: ELEVARE_LOGO_BASE64 }} style={styles.sidebarElevare} resizeMode="contain" />
              ) : (
                <Text style={styles.sidebarFallbackLight}>Elevare Adhvara</Text>
              )}
            </View>
            <Text style={styles.sidebarTitle}>PlanHim</Text>
            <Text style={styles.sidebarTag}>HMIF • Kabinet Elevare Adhvara</Text>
          </View>

          <View style={styles.sidebarGoldDivider} />

          <ScrollView style={styles.navScroll} contentContainerStyle={styles.navList} showsVerticalScrollIndicator={false}>
            <Text style={styles.navGroupLabel}>MENU UTAMA</Text>
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => onSelectNav(item.key)}
                  style={({ pressed }) => [
                    styles.navItem,
                    active && styles.navItemActive,
                    pressed && styles.navItemPressed,
                  ]}
                >
                  <Ionicons
                    name={active ? item.activeIcon : item.icon}
                    size={19}
                    color={active ? colors.gold : colors.textCream}
                  />
                  <Text style={[styles.navItemText, active && styles.navItemTextActive]} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.sidebarFooter}>
            <Pressable
              onPress={onManageCategories}
              style={({ pressed }) => [styles.sidebarActionGold, pressed && styles.navItemPressed]}
            >
              <Ionicons name="folder-open-outline" size={18} color={colors.textLight} />
              <Text style={styles.sidebarActionText}>Kelola Kategori</Text>
            </Pressable>

            <Pressable
              onPress={onLogout}
              style={({ pressed }) => [styles.sidebarActionLogout, pressed && styles.navItemPressed]}
            >
              <Ionicons name="log-out-outline" size={18} color="#FECDD3" />
              <Text style={styles.sidebarActionLogoutText}>Keluar</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.desktopMain}>
          <View style={[styles.topbar, isCompactDesktop && styles.topbarCompact]}>
            <View style={styles.topbarTitleBox}>
              <Text style={styles.topbarTitle} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.topbarSub} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              accessible={false}
              onPress={() => searchInputRef.current?.focus()}
              style={[
                styles.topbarSearchWrap,
                WEB_SEARCH_RING_IDLE,
                isSearchFocused && styles.topbarSearchWrapFocused,
                isSearchFocused && WEB_SEARCH_RING_DESKTOP,
              ]}
            >
              <Ionicons
                name="search-outline"
                size={17}
                color={isSearchFocused || search.length > 0 ? colors.navy : colors.muted}
              />
              <TextInput
                ref={searchInputRef}
                accessibilityLabel="Cari tugas atau program kerja"
                style={[styles.topbarSearchInput, WEB_NO_OUTLINE]}
                placeholder="Cari tugas atau program kerja..."
                placeholderTextColor="#8B919A"
                value={search}
                onChangeText={onChangeSearch}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                returnKeyType="search"
              />
              {search.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus pencarian"
                  onPress={handleClearSearch}
                  hitSlop={8}
                  style={styles.clearSearchBtn}
                >
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </Pressable>
              ) : Platform.OS === 'web' && !isSearchFocused ? (
                <View style={styles.shortcutBadge}>
                  <Text style={styles.shortcutBadgeText}>Ctrl K</Text>
                </View>
              ) : null}
            </Pressable>

            <AnimatedPressable
              onPress={onCreateTask}
              onPressIn={onCtaIn}
              onPressOut={onCtaOut}
              style={[styles.topbarCta, ctaAnimStyle]}
            >
              <Ionicons name="add" size={18} color={colors.textLight} />
              <Text style={styles.topbarCtaText}>Tugas Baru</Text>
            </AnimatedPressable>

            <View style={styles.userBadge}>
              <View style={styles.userAvatar}>
                <Text style={styles.userAvatarText}>{getInitials(userName)}</Text>
              </View>
              {!isCompactDesktop && (
                <View style={styles.userMeta}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {userName}
                  </Text>
                  <Text style={styles.userRole} numberOfLines={1}>
                    {userNim ? `NIM ${userNim}` : 'Pengurus HMIF'}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.desktopBody}>
            <View style={styles.desktopContainer}>{children}</View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.mobileRoot}>
      <StatusBar style="light" />

      <LinearGradient
        colors={gradients.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.mobileHeader}
      >
        <SafeAreaView edges={['top']}>
          <View style={styles.mobileHeaderInner}>
            <View style={styles.mobileTopRow}>
              <BrandHeader variant="compact" />
              <View style={styles.mobileHeaderActions}>
                <Pressable onPress={onManageCategories} style={styles.mobileIconPill} accessibilityLabel="Kelola Kategori">
                  <Ionicons name="folder-open-outline" size={16} color={colors.textLight} />
                </Pressable>
                <Pressable onPress={onLogout} style={styles.mobileLogoutPill} accessibilityLabel="Keluar">
                  <Ionicons name="log-out-outline" size={16} color={colors.textLight} />
                </Pressable>
              </View>
            </View>

            <View style={styles.mobileGoldLine} />

            <View style={styles.mobileGreetingRow}>
              <View style={styles.mobileGreetingBox}>
                <Text style={styles.mobileGreetingSub} numberOfLines={1}>
                  Halo, {userName}
                </Text>
                <Text style={styles.mobilePageTitle} numberOfLines={1}>
                  {title}
                </Text>
              </View>
            </View>

            <Pressable
              accessible={false}
              onPress={() => searchInputRef.current?.focus()}
              style={[
                styles.mobileSearchWrap,
                WEB_SEARCH_RING_IDLE,
                isSearchFocused && styles.mobileSearchWrapFocused,
                isSearchFocused && WEB_SEARCH_RING_MOBILE,
              ]}
            >
              <Ionicons
                name="search-outline"
                size={16}
                color={isSearchFocused || search.length > 0 ? colors.navy : colors.muted}
              />
              <TextInput
                ref={searchInputRef}
                accessibilityLabel="Cari tugas"
                style={[styles.mobileSearchInput, WEB_NO_OUTLINE]}
                placeholder="Cari tugas atau program kerja..."
                placeholderTextColor="#8B919A"
                value={search}
                onChangeText={onChangeSearch}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                returnKeyType="search"
              />
              {search.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus pencarian"
                  onPress={handleClearSearch}
                  hitSlop={8}
                  style={styles.clearSearchBtn}
                >
                  <Ionicons name="close-circle" size={17} color={colors.muted} />
                </Pressable>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <View style={styles.mobileBody}>{children}</View>

      <AnimatedPressable
        accessibilityLabel="Tambah tugas"
        style={[styles.mobileFab, ctaAnimStyle]}
        onPress={onCreateTask}
        onPressIn={onCtaIn}
        onPressOut={onCtaOut}
      >
        <Ionicons name="add" size={28} color={colors.textLight} />
      </AnimatedPressable>

      <SafeAreaView edges={['bottom']} style={styles.bottomBarSafe}>
        <View style={styles.bottomBar}>
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.key;
            return (
              <Pressable key={item.key} onPress={() => onSelectNav(item.key)} style={styles.bottomTab}>
                <Ionicons
                  name={active ? item.activeIcon : item.icon}
                  size={20}
                  color={active ? colors.gold : colors.textCream}
                />
                <Text style={[styles.bottomTabText, active && styles.bottomTabTextActive]} numberOfLines={1}>
                  {item.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  desktopRoot: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  sidebar: {
    width: 248,
    backgroundColor: colors.navy,
    borderRightWidth: 2,
    borderRightColor: colors.gold,
    paddingHorizontal: 16,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },
  sidebarCompact: {
    width: 216,
    paddingHorizontal: 12,
  },
  sidebarBrand: {
    gap: 8,
  },
  sidebarLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sidebarHmif: {
    width: 42,
    height: 42,
  },
  sidebarLogoDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.gold,
    opacity: 0.85,
  },
  sidebarElevare: {
    width: 120,
    height: 42,
  },
  sidebarFallbackGold: {
    color: colors.gold,
    fontWeight: '800',
    fontSize: 13,
  },
  sidebarFallbackLight: {
    color: colors.textLight,
    fontWeight: '800',
    fontSize: 12,
  },
  sidebarTitle: {
    color: colors.textLight,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  sidebarTag: {
    color: colors.textCream,
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.85,
  },
  sidebarGoldDivider: {
    height: 1,
    backgroundColor: colors.gold,
    opacity: 0.4,
    marginVertical: 16,
  },
  navScroll: {
    flex: 1,
  },
  navList: {
    gap: 6,
    paddingBottom: 12,
  },
  navGroupLabel: {
    color: colors.gold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
    paddingHorizontal: 10,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  navItemActive: {
    backgroundColor: colors.maroon,
    borderLeftColor: colors.gold,
  },
  navItemPressed: {
    opacity: 0.8,
  },
  navItemText: {
    color: colors.textCream,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  navItemTextActive: {
    color: colors.textLight,
    fontWeight: '800',
  },
  sidebarFooter: {
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(169, 134, 67, 0.35)',
  },
  sidebarActionGold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gold,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  sidebarActionText: {
    color: colors.textLight,
    fontWeight: '700',
    fontSize: 13,
  },
  sidebarActionLogout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(163, 11, 46, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(163, 11, 46, 0.65)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  sidebarActionLogoutText: {
    color: '#FECDD3',
    fontWeight: '700',
    fontSize: 13,
  },

  desktopMain: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  topbar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  topbarCompact: {
    paddingHorizontal: 14,
    gap: 10,
  },
  topbarTitleBox: {
    flexShrink: 1,
    minWidth: 110,
    maxWidth: 230,
  },
  topbarTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.navy,
  },
  topbarSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  topbarSearchWrap: {
    flex: 1,
    flexShrink: 1,
    minWidth: 140,
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  topbarSearchWrapFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: colors.gold,
  },
  topbarSearchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.navy,
    minWidth: 0,
    height: '100%',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 2,
    borderRadius: 999,
  },
  shortcutBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shortcutBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  topbarCta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
    backgroundColor: colors.crimson,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 10,
  },
  topbarCtaText: {
    color: colors.textLight,
    fontWeight: '700',
    fontSize: 13,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 10,
    paddingLeft: 12,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    maxWidth: 200,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.navy,
    borderWidth: 1.5,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    color: colors.textLight,
    fontWeight: '800',
    fontSize: 13,
  },
  userMeta: {
    flexShrink: 1,
  },
  userName: {
    color: colors.navy,
    fontWeight: '700',
    fontSize: 13,
  },
  userRole: {
    color: colors.muted,
    fontSize: 11,
  },
  desktopBody: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
  },
  desktopContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 1200,
  },

  mobileRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  mobileHeader: {
    borderBottomWidth: 2,
    borderBottomColor: colors.gold,
  },
  mobileHeaderInner: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  mobileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mobileHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mobileIconPill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileLogoutPill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(163, 11, 46, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(250, 250, 250, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileGoldLine: {
    height: 1,
    backgroundColor: colors.gold,
    opacity: 0.45,
  },
  mobileGreetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mobileGreetingBox: {
    flex: 1,
  },
  mobileGreetingSub: {
    color: colors.textCream,
    fontSize: 12,
    opacity: 0.9,
  },
  mobilePageTitle: {
    color: colors.textLight,
    fontSize: 18,
    fontWeight: '800',
  },
  mobileSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  mobileSearchWrapFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: colors.gold,
  },
  mobileSearchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.navy,
    minWidth: 0,
    height: '100%',
    paddingVertical: 0,
  },
  mobileBody: {
    flex: 1,
  },
  mobileFab: {
    position: 'absolute',
    right: 18,
    bottom: 80,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.crimson,
    borderWidth: 2,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  bottomBarSafe: {
    backgroundColor: colors.navy,
    borderTopWidth: 1.5,
    borderTopColor: colors.gold,
  },
  bottomBar: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 2,
  },
  bottomTabText: {
    color: colors.textCream,
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.85,
  },
  bottomTabTextActive: {
    color: colors.gold,
    fontWeight: '800',
    opacity: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
