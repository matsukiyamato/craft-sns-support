import { StepProgress } from '../components/DesignParts';
import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDemo } from '../contexts/DemoContext';
import { useDraft, getTargets } from '../contexts/DraftContext';

const labels = [
  '作品の説明に誤りがない。',
  'AIが生成した内容を確認した。',
  '写真と文章の内容が一致している。',
  '写真の使用権限に問題がない。',
];

export default function FinalConfirmScreen() {
  const { profile } = useDemo();
  const { draft, setSavedPosts } = useDraft();

  const [checks, setChecks] = useState([
    false, false, false, false,
  ]);

  const targets = getTargets(draft.sns);

  const hasRequiredText = targets.every((sns) => {
    const post = draft.posts[sns];

    return Boolean(
      post.ja.trim() &&
      (post.language === '日本語' || post.en.trim())
    );
  });

  const canSave =
    draft.hasPhoto &&
    draft.consents.every(Boolean) &&
    checks.every(Boolean) &&
    hasRequiredText;

  function save() {
    if (!canSave) return;

    setSavedPosts((prev) => [
      {
        id: Date.now().toString(),
        savedAt: new Date().toISOString(),
        craft: profile?.craft ?? '美濃焼',
        draft,
      },
      ...prev,
    ]);

    router.replace('/complete');
  }

  return (
    <Screen>
      <StepProgress step={4} />
      <Text style={styles.heading}>最終確認</Text>

      <Card>
        <Text style={styles.title}>投稿先SNS</Text>
        <Text>{draft.sns}</Text>

        <Text style={styles.title}>作品の写真</Text>
        <Text>デモ用写真 1枚</Text>
      </Card>

      {targets.map((sns) => {
        const post = draft.posts[sns];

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

      <Card>
        <Text style={styles.title}>最終確認項目</Text>

        {labels.map((label, index) => (
          <Pressable
            key={label}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: checks[index] }}
            style={styles.checkRow}
            onPress={() =>
              setChecks((prev) =>
                prev.map((value, i) => i === index ? !value : value)
              )
            }
          >
            <Text style={styles.check}>
              {checks[index] ? '☑' : '☐'}
            </Text>
            <Text style={styles.checkLabel}>{label}</Text>
          </Pressable>
        ))}

        {!hasRequiredText && (
          <Text style={styles.error}>
            必要な投稿文が入力されていません。
          </Text>
        )}
      </Card>

      <AppButton
        title="内容を確認して保存する"
        disabled={!canSave}
        onPress={save}
      />

      <AppButton
        title="投稿文の編集に戻る"
        secondary
        onPress={() => router.replace('/post-edit')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: {
    color: colors.primary,
    fontWeight: '600',
  },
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
  body: {
    fontSize: 16,
    lineHeight: 26,
    color: colors.text,
  },
  tags: {
    color: colors.primary,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
  },
  check: {
    fontSize: 24,
    color: colors.primary,
  },
  checkLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  error: {
    color: colors.error,
  },
});