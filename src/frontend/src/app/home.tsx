import { router } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { BottomNav } from '../components/BottomNav';
import { useDemo } from '../contexts/DemoContext';
import { useDraft, createDraft } from '../contexts/DraftContext';

export default function HomeScreen() {
  const { profile } = useDemo();
  const { setDraft, savedPosts } = useDraft();

  const craft = profile?.craft ?? '美濃焼';

  return (
    <Screen footer={<BottomNav active="home" />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>匠つむぎ</Text>
          <Text style={styles.description}>
            {profile?.username ?? 'デモユーザー'}
          </Text>
        </View>
        <Text style={styles.craft}>{craft}</Text>
      </View>

      <Text style={styles.heading}>
        あなたの作品の魅力を伝えましょう。
      </Text>

      <Card>
        <View style={styles.imagePlaceholder}>
          <Text style={styles.description}>
            {craft}の代表的な画像
          </Text>
          <Text style={styles.description}>
            ユーザー自身が登録予定
          </Text>
        </View>

        <Text style={styles.title}>AIで投稿を作成</Text>

        <Text style={styles.description}>
          写真と簡単な説明から、SNS向けの投稿文を作成できます。
        </Text>

        <AppButton
          title="投稿を作成する"
          onPress={() => {
            setDraft(createDraft());
            router.replace('/photo-input');
          }}
        />
      </Card>

      <Card>
        <Text style={styles.title}>最近作成した投稿内容</Text>
        <Text style={styles.description}>
          {savedPosts.length > 0 ? savedPosts[0].craft + 'の投稿を保存済みです。' : 'まだ投稿はありません。'}
        </Text>
      </Card>

      <AppButton
        title="工芸品情報を確認する"
        secondary
        onPress={() => router.replace('/craft-info')}
      />

      <AppButton
        title="ログアウト"
        secondary
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
  },
  craft: {
    backgroundColor: colors.primaryLight,
    color: colors.primary,
    padding: 8,
    borderRadius: 8,
    fontWeight: '600',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
  },
  imagePlaceholder: {
    minHeight: 128,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});