import { useLocalSearchParams, router } from 'expo-router';
import { Text, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDraft, getTargets } from '../contexts/DraftContext';

export default function HistoryDetailScreen() {
  const { id } = useLocalSearchParams();
  const { savedPosts, setDraft } = useDraft();

  const item = savedPosts.find((post) => post.id === id);

  if (!item) {
    return (
      <Screen>
        <Text>対象の投稿が見つかりません。</Text>
        <AppButton
          title="投稿履歴へ戻る"
          onPress={() => router.replace('/history')}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppButton
        title="投稿履歴へ戻る"
        secondary
        onPress={() => router.replace('/history')}
      />

      <Text style={styles.heading}>投稿詳細</Text>

      <Card>
        <Text style={styles.status}>確認済み</Text>
        <Text style={styles.title}>{item.craft}</Text>
        <Text>投稿先：{item.draft.sns}</Text>
        <Text>写真：デモ用写真 1枚</Text>
        <Text>
          保存日時：{new Date(item.savedAt).toLocaleString('ja-JP')}
        </Text>
      </Card>

      {getTargets(item.draft.sns).map((sns) => {
        const post = item.draft.posts[sns];

        return (
          <Card key={sns}>
            <Text style={styles.title}>{sns}</Text>
            <Text>投稿言語：{post.language}</Text>

            {post.language !== 'English' && (
              <>
                <Text style={styles.body}>{post.ja}</Text>
                <Text style={styles.tags}>{post.jaTags}</Text>
              </>
            )}

            {post.language !== '日本語' && (
              <>
                <Text style={styles.body}>{post.en}</Text>
                <Text style={styles.tags}>{post.enTags}</Text>
              </>
            )}
          </Card>
        );
      })}

      <AppButton
        title="投稿文を再編集する"
        onPress={() => {
          setDraft(item.draft);
          router.replace('/post-edit');
        }}
      />

      <AppButton
        title="投稿済みとして記録する（未実装）"
        secondary
        disabled
        onPress={() => {}}
      />

      <AppButton
        title="履歴を削除する（未実装）"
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
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },
  status: {
    color: colors.success,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
    lineHeight: 26,
    color: colors.text,
  },
  tags: {
    color: colors.primary,
  },
});