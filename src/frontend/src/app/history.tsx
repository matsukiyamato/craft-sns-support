import { useState } from 'react';
import { router } from 'expo-router';
import { Text, StyleSheet } from 'react-native';

import { Screen, Card, AppButton, AppInput } from '../components/ui';
import { BottomNav } from '../components/BottomNav';
import { colors } from '../constants/theme';
import { useDraft, getTargets, createDraft } from '../contexts/DraftContext';

const filters = ['すべて', 'Instagram', 'Facebook'] as const;
type Filter = (typeof filters)[number];

export default function HistoryScreen() {
  const { savedPosts, setDraft } = useDraft();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('すべて');

  const filtered = savedPosts.filter((item) => {
    const targets = getTargets(item.draft.sns);

    const matchesSns =
      filter === 'すべて' || targets.includes(filter);

    const text = [
      item.craft,
      item.draft.summary,
      ...targets.map((sns) => item.draft.posts[sns].ja),
    ].join(' ');

    return matchesSns && text.includes(search);
  });

  return (
    <Screen footer={<BottomNav active="history" />}>
      <Text style={styles.heading}>投稿履歴</Text>

      <Card>
        <AppInput
          label="検索"
          placeholder="工芸品名や文章で検索"
          value={search}
          onChangeText={setSearch}
        />

        {filters.map((item) => (
          <AppButton
            key={item}
            title={item}
            secondary={filter !== item}
            onPress={() => setFilter(item)}
          />
        ))}
      </Card>

      {filtered.length === 0 && (
        <Card>
          <Text style={styles.description}>
            {savedPosts.length === 0
              ? 'まだ投稿履歴がありません。'
              : '条件に一致する投稿がありません。'}
          </Text>

          <AppButton
            title="投稿を作成する"
            onPress={() => {
              setDraft(createDraft());
              router.replace('/photo-input');
            }}
          />
        </Card>
      )}

      {filtered.map((item) => (
        <Card key={item.id}>
          <Text style={styles.status}>確認済み</Text>
          <Text style={styles.title}>{item.craft}</Text>
          <Text>投稿先：{item.draft.sns}</Text>

          <Text numberOfLines={2}>
            {item.draft.posts[getTargets(item.draft.sns)[0]].ja}
          </Text>

          <Text style={styles.description}>
            {new Date(item.savedAt).toLocaleString('ja-JP')}
          </Text>

          <AppButton
            title="詳細を見る"
            secondary
            onPress={() =>
              router.replace({
                pathname: '/history-detail',
                params: { id: item.id },
              })
            }
          />
        </Card>
      ))}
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
  status: {
    color: colors.success,
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
  },
});