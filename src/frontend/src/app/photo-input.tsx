import { StepProgress } from '../components/DesignParts';
import { router } from 'expo-router';
import { Text, View, Pressable, StyleSheet } from 'react-native';

import { Screen, Card, AppInput, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDraft } from '../contexts/DraftContext';
import type { SnsTarget } from '../contexts/DraftContext';

const targets: SnsTarget[] = ['Instagram', 'Facebook', '両方'];

const consentLabels = [
  '外部AIサービスに写真や入力情報が送信されることを理解した。',
  '無料枠における送信データの取り扱いを確認した。',
  '写真を使用する権利を保有している。',
  '写真に個人情報や機密情報が含まれていない。',
];

export default function PhotoInputScreen() {
  const { draft, setDraft } = useDraft();

  const canAnalyze =
    draft.hasPhoto && draft.consents.every(Boolean);

  return (
    <Screen>
      <AppButton
        title="ホームへ戻る"
        secondary
        onPress={() => router.replace('/home')}
      />

      <StepProgress step={1} />
      <Text style={styles.heading}>写真・概要入力</Text>

      <Card>
        <Text style={styles.title}>作品の写真</Text>

        <View style={styles.photo}>
          <Text style={styles.description}>
            {draft.hasPhoto ? 'デモ用画像（仮）' : '写真を選択してください'}
          </Text>
          <Text style={styles.description}>
            {draft.hasPhoto ? '1 / 10枚' : '0 / 10枚'}
          </Text>
        </View>

        <AppButton
          title={draft.hasPhoto ? '写真を削除する' : 'デモ用写真を選択する'}
          secondary
          onPress={() =>
            setDraft((prev) => ({
              ...prev,
              hasPhoto: !prev.hasPhoto,
              consents: [false, false, false, false],
            }))
          }
        />

        <Text style={styles.description}>
          JPG / JPEG / PNG
        </Text>
      </Card>

      <Card>
        <AppInput
          label="作品の概要（任意）"
          placeholder="作品の特徴や伝えたいことを入力"
          value={draft.summary}
          multiline
          style={{ minHeight: 100, textAlignVertical: 'top', paddingTop: 12 }}
          onChangeText={(summary) =>
            setDraft((prev) => ({ ...prev, summary }))
          }
        />
      </Card>

      <Card>
        <Text style={styles.title}>投稿先SNS</Text>

        {targets.map((sns) => (
          <Pressable
            key={sns}
            accessibilityRole="radio"
            accessibilityState={{ checked: draft.sns === sns }}
            onPress={() =>
              setDraft((prev) => ({ ...prev, sns }))
            }
            style={[
              styles.option,
              draft.sns === sns && styles.selected,
            ]}
          >
            <Text style={styles.optionText}>
              {draft.sns === sns ? '●' : '○'} {sns}
            </Text>
          </Pressable>
        ))}
      </Card>

      <Card>
        <Text style={styles.title}>AI利用に関する確認</Text>

        <Text style={styles.description}>
          デモ版のため、実際の外部送信は行われません。
        </Text>

        {consentLabels.map((label, index) => (
          <Pressable
            key={label}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: draft.consents[index] }}
            onPress={() =>
              setDraft((prev) => ({
                ...prev,
                consents: prev.consents.map((value, i) =>
                  i === index ? !value : value
                ),
              }))
            }
            style={styles.checkRow}
          >
            <Text style={styles.check}>
              {draft.consents[index] ? '☑' : '☐'}
            </Text>
            <Text style={styles.checkLabel}>{label}</Text>
          </Pressable>
        ))}
      </Card>

      <AppButton
        title="AIで写真を分析する"
        disabled={!canAnalyze}
        onPress={() => router.replace('/image-recognizing')}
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
  photo: {
    minHeight: 140,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  option: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  selected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  optionText: {
    color: colors.primary,
    fontSize: 16,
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
});