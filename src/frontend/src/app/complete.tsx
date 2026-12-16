import { router } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDraft } from '../contexts/DraftContext';

export default function CompleteScreen() {
  const { savedPosts } = useDraft();
  const latest = savedPosts[0];

  return (
    <Screen>
      <Text style={styles.brand}>匠つむぎ</Text>

      <Card>
        <View style={styles.successIcon}>
          <Text style={styles.check}>✓</Text>
        </View>

        <Text style={styles.heading}>作成完了</Text>

        <Text style={styles.description}>
          投稿内容を確認済みとして一時保存しました。
        </Text>

        <Text style={styles.description}>
          投稿先：{latest?.draft.sns ?? '未設定'}
        </Text>

        <Text style={styles.description}>
          実際のSNS投稿は行われていません。
        </Text>

        <AppButton
          title="作成した内容を確認する"
          disabled={!latest}
          onPress={() => {
            if (latest) {
              router.replace({
                pathname: '/history-detail',
                params: { id: latest.id },
              });
            }
          }}
        />

        <AppButton
          title="投稿履歴を見る"
          secondary
          onPress={() => router.replace('/history')}
        />

        <AppButton
          title="ホームに戻る"
          secondary
          onPress={() => router.replace('/home')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
  },
  successIcon: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.successBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    fontSize: 40,
    color: colors.success,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    color: colors.textMuted,
    textAlign: 'center',
  },
});