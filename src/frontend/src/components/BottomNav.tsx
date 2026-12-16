import { router } from 'expo-router';
import { Pressable, Text, View, StyleSheet } from 'react-native';

import { colors } from '../constants/theme';
import { useDraft, createDraft } from '../contexts/DraftContext';

type Tab = 'home' | 'create' | 'history' | 'settings';

const tabs: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'ホーム', icon: '⌂' },
  { key: 'create', label: '投稿作成', icon: '＋' },
  { key: 'history', label: '投稿履歴', icon: '≡' },
  { key: 'settings', label: '設定', icon: '⚙' },
];

export function BottomNav({ active }: { active: Tab }) {
  const { setDraft } = useDraft();

  function navigate(tab: Tab) {
    switch (tab) {
      case 'home':
        router.replace('/home');
        break;
      case 'create':
        setDraft(createDraft());
        router.replace('/photo-input');
        break;
      case 'history':
        router.replace('/history');
        break;
      case 'settings':
        router.replace('/settings');
        break;
    }
  }

  return (
    <View style={styles.container}>
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          accessibilityRole="button"
          accessibilityState={{ selected: active === tab.key }}
          onPress={() => navigate(tab.key)}
          style={[
            styles.tab,
            active === tab.key && styles.active,
          ]}
        >
          <Text style={styles.icon}>{tab.icon}</Text>
          <Text style={styles.label}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  tab: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  active: {
    backgroundColor: colors.primaryLight,
  },
  icon: {
    fontSize: 23,
    color: colors.primary,
  },
  label: {
    fontSize: 12,
    color: colors.primary,
  },
});