import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  DESKTOP_BREAKPOINT,
  EASING_ENTER,
  EASING_EXIT,
  MOTION_DURATION,
  SPRING_SHEET,
  useMotionConfig,
} from '../../constants/motion';

export interface MotionModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  maxWidth?: number;
  dismissOnBackdrop?: boolean;
}

/**
 * MotionModal (Spring + Exit Animation + Ease-out)
 * - Mobile (< 768px): Bottom sheet slide-up berbasis spring + scroll aman untuk layar pendek
 * - Desktop/Web (>= 768px): Modal tengah scale 0.96 -> 1 + fade ease-out
 * - Exit: lebih cepat (150ms) sebelum modal benar-benar unmount
 */
export function MotionModal({
  visible,
  onClose,
  children,
  contentStyle,
  maxWidth = 520,
  dismissOnBackdrop = true,
}: MotionModalProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP_BREAKPOINT;
  const { reducedMotion } = useMotionConfig();

  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    let unmountTimer: ReturnType<typeof setTimeout> | undefined;

    if (visible) {
      setMounted(true);
      if (reducedMotion) {
        progress.value = withTiming(1, { duration: MOTION_DURATION.micro });
      } else if (isDesktop) {
        progress.value = withTiming(1, {
          duration: MOTION_DURATION.enter,
          easing: EASING_ENTER,
        });
      } else {
        progress.value = withSpring(1, SPRING_SHEET);
      }
    } else if (mounted) {
      const exitMs = reducedMotion ? 130 : MOTION_DURATION.exit;
      progress.value = withTiming(0, {
        duration: exitMs,
        easing: EASING_EXIT,
      });
      unmountTimer = setTimeout(() => {
        setMounted(false);
      }, exitMs + 16);
    }

    return () => {
      if (unmountTimer) clearTimeout(unmountTimer);
    };
  }, [visible, mounted, isDesktop, reducedMotion, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const cardStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return { opacity: progress.value };
    }

    if (isDesktop) {
      return {
        opacity: progress.value,
        transform: [
          { scale: interpolate(progress.value, [0, 1], [0.96, 1]) },
          { translateY: interpolate(progress.value, [0, 1], [8, 0]) },
        ],
      };
    }

    return {
      opacity: interpolate(progress.value, [0, 0.35, 1], [0, 1, 1]),
      transform: [
        { translateY: interpolate(progress.value, [0, 1], [280, 0]) },
      ],
    };
  });

  if (!mounted) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={mounted}
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.root,
          isDesktop ? styles.rootDesktop : styles.rootMobile,
        ]}
      >
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            style={styles.backdropPress}
            onPress={dismissOnBackdrop ? onClose : undefined}
            accessibilityRole="button"
            accessibilityLabel="Tutup modal"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            isDesktop
              ? [styles.cardDesktop, { maxWidth }]
              : styles.cardMobile,
            contentStyle,
            cardStyle,
          ]}
        >
          {!isDesktop ? <View style={styles.sheetHandle} /> : null}
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollInner}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  rootDesktop: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  rootMobile: {
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  backdropPress: {
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    overflow: 'hidden',
  },
  cardDesktop: {
    borderRadius: 18,
    padding: 24,
    maxHeight: '92%',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  cardMobile: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '90%',
  },
  scrollInner: {
    flexGrow: 0,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
});
