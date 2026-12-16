import { router } from 'expo-router';
import { Text, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { BottomNav } from '../components/BottomNav';
import { colors } from '../constants/theme';
import { useDemo } from '../contexts/DemoContext';

export default function SettingsScreen() {
  const { profile } = useDemo();

  return (
    <Screen footer={<BottomNav active="settings" />}>
      <Text style={styles.heading}>設定</Text>

      <Card>
        <Text style={styles.title}>アカウント情報</Text>

        <Text style={styles.label}>ユーザー名</Text>
        <Text>{profile?.username ?? 'デモユーザー'}</Text>

        <Text style={styles.label}>担当する工芸品</Text>
        <Text>{profile?.craft ?? '美濃焼'}</Text>
      </Card>

      <Card>
        <Text style={styles.title}>AI利用について</Text>

        <Text style={styles.description}>
          写真や入力情報を基に投稿文を作成する発信支援アプリです。
        </Text>

        <Text style={styles.description}>
          現在はデモ版のため、外部AIへの送信やSNS投稿は行われません。
        </Text>
      </Card>

      <Card>
        <Text style={styles.title}>アプリ情報</Text>
        <Text>アプリ名：匠つむぎ</Text>
        <Text>開発用プロトタイプ</Text>
      </Card>

      <AppButton
        title="ログアウト"
        secondary
        onPress={() => router.replace('/')}
      />

      <AppButton
        title="アカウントを削除する（未実装）"
        secondary
        disabled
        onPress={() => {}}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  label: {
    fontWeight: '600',
    color: colors.textMuted,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.textMuted,
  },
});