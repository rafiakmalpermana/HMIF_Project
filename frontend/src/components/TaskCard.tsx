import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { AnimatedCheckbox } from '../../components/motion';
import { SPRING_SNAPPY, useMotionConfig } from '../../constants/motion';
import { formatDateTime, fromApiDate } from '../date';
import { colors, priorityInfo, statusInfo, typeInfo } from '../theme';
import { getTaskCategories, type CategoryType, type Task } from '../types';
import { Badge, ui } from './ui';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function TaskCard({
  task,
  activeType,
  selected = false,
  onPress,
  onToggleDone,
}: {
  task: Task;
  activeType?: CategoryType;
  selected?: boolean;
  onPress: () => void;
  onToggleDone?: (task: Task) => void;
}) {
  const { reducedMotion } = useMotionConfig();
  const pressScale = useSharedValue(1);
  const pressOpacity = useSharedValue(1);

  const taskCategories = getTaskCategories(task);
  const accentCategory =
    (activeType ? taskCategories.find((c) => c.type === activeType) : undefined) ?? taskCategories[0];
  const accentInfo = typeInfo[accentCategory?.type ?? task.category_type] ?? typeInfo.departemen;

  const priority = priorityInfo[task.priority];
  const status = statusInfo[task.status];
  const done = task.status === 'done';
  const overdue = !done && fromApiDate(task.deadline).getTime() < Date.now();

  const animatedCardStyle = useAnimatedStyle(() => ({
    opacity: pressOpacity.value,
    transform: [{ scale: pressScale.value }],
  }));

  const handlePressIn = () => {
    pressOpacity.value = withTiming(0.88, { duration: 80 });
    pressScale.value = reducedMotion ? withTiming(0.99, { duration: 90 }) : withSpring(0.985, SPRING_SNAPPY);
  };

  const handlePressOut = () => {
    pressOpacity.value = withTiming(1, { duration: 120 });
    pressScale.value = reducedMotion ? withTiming(1, { duration: 90 }) : withSpring(1, SPRING_SNAPPY);
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        ui.card,
        styles.card,
        { borderLeftColor: accentInfo.color },
        selected && styles.selectedCard,
        animatedCardStyle,
      ]}
    >
      <View style={styles.topRow}>
        {onToggleDone ? (
          <View style={styles.checkWrap}>
            <AnimatedCheckbox
              checked={done}
              onToggle={() => onToggleDone(task)}
              activeColor="#2F6F4E"
              inactiveBorderColor={colors.gold}
              size={22}
              accessibilityLabel={`Tandai ${task.title} ${done ? 'belum selesai' : 'selesai'}`}
            />
          </View>
        ) : null}

        <View style={styles.body}>
          <Text style={[styles.title, done && styles.done]} numberOfLines={2}>
            {task.title}
          </Text>
          <Text style={[styles.deadline, overdue && styles.overdue]}>
            {formatDateTime(fromApiDate(task.deadline))}
            {overdue ? ' • Terlambat' : ''}
          </Text>
        </View>
      </View>

      <View style={ui.row}>
        {taskCategories.map((cat) => {
          const info = typeInfo[cat.type] ?? typeInfo.departemen;
          const prefix = cat.type === 'timeline_proker' ? 'Timeline' : info.label;
          return <Badge key={cat.id} label={`${prefix}: ${cat.name}`} color={info.color} bg={info.bg} />;
        })}
        <Badge label={`Prioritas ${priority.label}`} color={priority.color} />
        <Badge label={status.label} color={status.color} />
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderLeftWidth: 5,
    marginBottom: 12,
    gap: 8,
  },
  selectedCard: {
    borderColor: colors.gold,
    borderWidth: 1.5,
    backgroundColor: '#FFFDF8',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkWrap: {
    paddingTop: 2,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  done: {
    textDecorationLine: 'line-through',
    color: colors.muted,
  },
  deadline: {
    color: colors.muted,
    fontSize: 13,
  },
  overdue: {
    color: colors.danger,
    fontWeight: '600',
  },
});
