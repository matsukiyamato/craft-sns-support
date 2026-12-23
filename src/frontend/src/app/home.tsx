import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { BottomNav } from '../components/BottomNav';
import { useDemo, crafts } from '../contexts/DemoContext';
import type { Craft } from '../contexts/DemoContext';
import { useDraft, createDraft } from '../contexts/DraftContext';
import {
  countCraftPosts,
  removeCraftPosts,
} from '../data/craftHistory';

export default function HomeScreen() {
  const { profile, changeCraft, craftInfo } = useDemo();
  const { setDraft, savedPosts, setSavedPosts } = useDraft();

  const craft = profile?.craft ?? '美濃焼';

  const [selecting, setSelecting] = useState(false);
  const [selectedCraft, setSelectedCraft] = useState<Craft>(craft);

  const deleteCount = countCraftPosts(savedPosts, craft);

  function confirmChange() {
    if (!profile || selectedCraft === craft) return;

    setSavedPosts((previous) =>
      removeCraftPosts(previous, craft)
    );

    setDraft(createDraft());
    changeCraft(selectedCraft);
    setSelecting(false);
  }

  return (
    <Screen footer={<BottomNav active="home" />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>匠つむぎ</Text>

          <Text style={styles.description}>
            {profile?.username ?? 'デモユーザー'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="工芸品を変更する"
          accessibilityState={{ expanded: selecting }}
          disabled={!profile}
          onPress={() => {
            setSelectedCraft(craft);
            setSelecting(!selecting);
          }}
          style={styles.craftButton}
        >
          <Text style={styles.craft}>{craft} ▼</Text>
        </Pressable>
      </View>

      {selecting && (
        <Card>
          <Text style={styles.title}>
            工芸品を変更する
          </Text>

          {crafts.map((item) => (
            <AppButton
              key={item}
              title={item === craft ? item + '（現在）' : item}
              secondary={selectedCraft !== item}
              onPress={() => setSelectedCraft(item)}
            />
          ))}

          {selectedCraft !== craft && (
            <View style={styles.warning}>
              <Text style={styles.warningText}>
                {craft}から{selectedCraft}に変更します。
              </Text>

              <Text style={styles.warningText}>
                変更前の投稿履歴{deleteCount}件が削除されます。
                作成途中の投稿内容も初期化されます。
              </Text>
            </View>
          )}

          <AppButton
            title="確認して変更する"
            disabled={selectedCraft === craft}
            onPress={confirmChange}
          />

          <AppButton
            title="キャンセル"
            secondary
            onPress={() => {
              setSelectedCraft(craft);
              setSelecting(false);
            }}
          />
        </Card>
      )}

      <Text style={styles.heading}>
        あなたの作品の魅力を伝えましょう。
      </Text>

      <Card>
        <View style={styles.imagePlaceholder}>
          <Text style={styles.description}>
            {craft}の代表的な画像
          </Text>

          <Text style={styles.description}>
            {craftInfo.representativeImage
              ? 'デモ画像登録済み'
              : '代表画像は未登録です'}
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
          {savedPosts.length > 0
            ? savedPosts[0].craft + 'の投稿を保存済みです。'
            : 'まだ投稿はありません。'}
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
  craftButton: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 8,
  },
  craft: {
    color: colors.primary,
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
  warning: {
    padding: 12,
    backgroundColor: colors.warningBackground,
    borderRadius: 8,
    gap: 8,
  },
  warningText: {
    color: colors.warning,
    fontSize: 14,
    lineHeight: 22,
  },
});