import { useEffect } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Text, StyleSheet } from 'react-native';

import { Screen, Card } from '../components/ui';
import { colors } from '../constants/theme';
import { useDemo } from '../contexts/DemoContext';
import { useDraft, makeMockPost } from '../contexts/DraftContext';

export default function TextGeneratingScreen() {
  const { profile } = useDemo();
  const { setDraft } = useDraft();

  const craft = profile?.craft ?? '美濃焼';

  useEffect(() => {
    const timer = setTimeout(() => {
      setDraft((prev) => ({
        ...prev,
        posts: {
          Instagram: makeMockPost(prev, craft),
          Facebook: makeMockPost(prev, craft),
        },
      }));

      router.replace('/post-edit');
    }, 2500);

    return () => clearTimeout(timer);
  }, [craft, setDraft]);

  return (
    <Screen>
      <Text style={styles.heading}>AI投稿文生成</Text>

      <Card>
        <ActivityIndicator size="large" color={colors.primary} />

        <Text style={styles.title}>
          投稿文を生成しています...
        </Text>

        <Text style={styles.description}>
          工芸品の情報と画像の認識結果を基に文章を作成しています。
        </Text>

        <Text style={styles.description}>
          デモ処理中・実際のAI通信はありません。
        </Text>
      </Card>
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
    fontSize: 20,
    fontWeight: '600',
    color: colors.primary,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
});