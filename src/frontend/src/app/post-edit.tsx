import { StepProgress } from '../components/DesignParts';
import { useState } from 'react';
import { router } from 'expo-router';
import { Text, StyleSheet } from 'react-native';

import { Screen, Card, AppInput, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDraft, getTargets } from '../contexts/DraftContext';
import type {
  Sns,
  Language,
  PostText,
} from '../contexts/DraftContext';

const languages: Language[] = [
  '日本語',
  'English',
  '日英併記',
];

export default function PostEditScreen() {
  const { draft, setDraft } = useDraft();

  const targets = getTargets(draft.sns);
  const [activeSns, setActiveSns] = useState<Sns>(targets[0]);

  const post = draft.posts[activeSns];

  function updatePost(values: Partial<PostText>) {
    setDraft((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [activeSns]: {
          ...prev.posts[activeSns],
          ...values,
        },
      },
    }));
  }

  return (
    <Screen>
      <AppButton
        title="認識結果へ戻る"
        secondary
        onPress={() => router.replace('/recognition-review')}
      />

      <StepProgress step={3} />
      <Text style={styles.heading}>投稿文の編集</Text>

      <Card>
        <Text style={styles.title}>投稿先SNS</Text>

        {targets.map((sns) => (
          <AppButton
            key={sns}
            title={sns}
            secondary={activeSns !== sns}
            onPress={() => setActiveSns(sns)}
          />
        ))}
      </Card>

      <Card>
        <Text style={styles.title}>投稿言語</Text>

        {languages.map((language) => (
          <AppButton
            key={language}
            title={language}
            secondary={post.language !== language}
            onPress={() => updatePost({ language })}
          />
        ))}
      </Card>

      <Card>
        <Text style={styles.title}>日本語の投稿文</Text>

        <AppInput
          label="本文"
          multiline
          value={post.ja}
          style={{ minHeight: 140, textAlignVertical: 'top' }}
          onChangeText={(ja) => updatePost({ ja })}
        />

        <AppInput
          label="ハッシュタグ"
          multiline
          value={post.jaTags}
          onChangeText={(jaTags) => updatePost({ jaTags })}
        />

        <Text style={styles.description}>
          本文：{post.ja.length}文字
        </Text>
      </Card>

      {post.language !== '日本語' && (
        <Card>
          <Text style={styles.title}>英語の投稿文</Text>

          <AppButton
            title="デモ英語文を生成する"
            secondary
            onPress={() =>
              updatePost({
                en: 'Discover the beauty of traditional Japanese pottery.',
                enTags: '#JapanesePottery #TraditionalCraft',
              })
            }
          />

          <AppInput
            label="English"
            multiline
            value={post.en}
            style={{ minHeight: 120, textAlignVertical: 'top' }}
            onChangeText={(en) => updatePost({ en })}
          />

          <AppInput
            label="English hashtags"
            value={post.enTags}
            onChangeText={(enTags) => updatePost({ enTags })}
          />
        </Card>
      )}

      <Text style={styles.description}>
        デモ用の生成文章です。内容は利用者が確認してください。
      </Text>

      <AppButton
        title="最終確認へ進む"
        onPress={() => router.replace('/final-confirm')}
      />

      <AppButton
        title="下書き保存（未実装）"
        secondary
        disabled
        onPress={() => {}}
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
  description: {
    fontSize: 14,
    color: colors.textMuted,
  },
});