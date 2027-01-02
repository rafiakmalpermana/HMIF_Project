import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  EASING_ENTER,
  MOTION_DURATION,
  useMotionConfig,
} from '../../constants/motion';

export interface CategoryTabItem {
  id: string;
  label: string;
  count?: number;
  color?: string;
}

export interface AnimatedCategoryTabsProps {
  items: CategoryTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  activeColor?: string;
  activeTextColor?: string;
  inactiveTextColor?: string;
  trackBackgroundColor?: string;
  style?: StyleProp<ViewStyle>;
}

interface TabMeasure {
  x: number;
  width: number;
}

/**
 * AnimatedCategoryTabs (Ease-out 200ms)
 * Filter tab kategori dengan indikator aktif yang meluncur halus antar pilihan.
 * Membersihkan cache ukuran lama ketika daftar tab berubah agar posisi selalu presisi.
 */
export function AnimatedCategoryTabs({
  items,
  activeId,
  onSelect,
  activeColor = '#1D4ED8',
  activeTextColor = '#FFFFFF',
  inactiveTextColor = '#475569',
  trackBackgroundColor = '#F1F5F9',
  style,
}: AnimatedCategoryTabsProps) {
  const { reducedMotion } = useMotionConfig();
  const [measures, setMeasures] = useState<Record<string, TabMeasure>>({});
  const initializedRef = useRef(false);

  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);

  const itemSignature = useMemo(() => items.map((item) => item.id).join('|'), [items]);

  // Bersihkan ukuran tab yang sudah tidak ada ketika daftar kategori berubah
  useEffect(() => {
    const validIds = new Set(items.map((item) => item.id));
    setMeasures((prev) => {
      let changed = false;
      const next: Record<string, TabMeasure> = {};
      Object.keys(prev).forEach((key) => {
        if (validIds.has(key)) {
          next[key] = prev[key];
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [itemSignature, items]);

  useEffect(() => {
    const target = measures[activeId];
    if (!target) {
      indicatorOpacity.value = 0;
      return;
    }

    if (!initializedRef.current || reducedMotion) {
      indicatorX.value = target.x;
      indicatorWidth.value = target.width;
      indicatorOpacity.value = 1;
      initializedRef.current = true;
      return;
    }

    indicatorX.value = withTiming(target.x, {
      duration: MOTION_DURATION.layout,
      easing: EASING_ENTER,
    });
    indicatorWidth.value = withTiming(target.width, {
      duration: MOTION_DURATION.layout,
      easing: EASING_ENTER,
    });
    indicatorOpacity.value = 1;
  }, [activeId, measures, reducedMotion, indicatorX, indicatorWidth, indicatorOpacity]);

  const activeItem = items.find((item) => item.id === activeId);
  const pillColor = activeItem?.color || activeColor;

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    width: indicatorWidth.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleTabLayout = (id: string) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    if (width <= 0) return;
    setMeasures((prev) => {
      const existing = prev[id];
      if (existing && Math.abs(existing.x - x) < 0.5 && Math.abs(existing.width - width) < 0.5) {
        return prev;
      }
      return { ...prev, [id]: { x, width } };
    });
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, style]}
    >
      <View style={[styles.track, { backgroundColor: trackBackgroundColor }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { backgroundColor: pillColor },
            indicatorStyle,
          ]}
        />

        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onLayout={handleTabLayout(item.id)}
              onPress={() => onSelect(item.id)}
              style={styles.tab}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: isActive ? activeTextColor : inactiveTextColor },
                ]}
              >
                {item.label}
                {typeof item.count === 'number' ? ` (${item.count})` : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 0,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 4,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: 9,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    zIndex: 1,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
