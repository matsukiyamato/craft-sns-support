import { Pressable, Text, View, StyleSheet } from 'react-native';
import { colors } from '../constants/theme';

export function BackLink({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.back}
    >
      <Text style={styles.backText}>← {title}</Text>
    </Pressable>
  );
}

export function StepProgress({
  step,
}: {
  step: number;
}) {
  return (
    <View style={styles.progressContainer}>
      <Text style={styles.label}>STEP {step} / 4</Text>

      <View style={styles.progressRow}>
        {[1, 2, 3, 4].map((number) => (
          <View
            key={number}
            style={[
              styles.progressBar,
              number <= step && styles.progressActive,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

type ChoiceTabsProps<T extends string> = {
  options: readonly T[];
  selected: T;
  onSelect: (value: T) => void;
};

export function ChoiceTabs<T extends string>({
  options,
  selected,
  onSelect,
}: ChoiceTabsProps<T>) {
  return (
    <View style={styles.tabs}>
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === option }}
          onPress={() => onSelect(option)}
          style={[
            styles.tab,
            selected === option && styles.selectedTab,
          ]}
        >
          <Text
            style={[
              styles.tabText,
              selected === option && styles.selectedText,
            ]}
          >
            {option}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  backText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  progressContainer: {
    gap: 8,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
  },
  progressBar: {
    flex: 1,
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
  },
  progressActive: {
    backgroundColor: colors.primary,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tab: {
    flexGrow: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  selectedTab: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  selectedText: {
    color: colors.surface,
  },
});