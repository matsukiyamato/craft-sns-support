import { StepProgress } from '../components/DesignParts';
import { router } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';

import { Screen, Card, AppInput, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDraft } from '../contexts/DraftContext';
import type { Draft } from '../contexts/DraftContext';

const fields: {
  key: keyof Draft['features'];
  label: string;
}[] = [
  { key: 'object', label: '器の種類' },
  { key: 'colors', label: '色彩' },
  { key: 'shape', label: '形状' },
  { key: 'pattern', label: '模様' },
  { key: 'texture', label: '視覚的な質感' },
];

export default function RecognitionReviewScreen() {
  const { draft, setDraft } = useDraft();

  return (
    <Screen>
      <AppButton
        title="写真入力へ戻る"
        secondary
        onPress={() => router.replace('/photo-input')}
      />

      <StepProgress step={2} />
      <Text style={styles.heading}>認識結果の確認</Text>

      <Card>
        <Text style={styles.notice}>
          以下はダミーの認識結果です。必要に応じて修正してください。
        </Text>
      </Card>

      <Card>
        <View style={styles.photo}>
          <Text style={styles.description}>写真 1（デモ用）</Text>
        </View>

        {fields.map(({ key, label }) => (
          <AppInput
            key={key}
            label={label}
            value={draft.features[key]}
            onChangeText={(value) =>
              setDraft((prev) => ({
                ...prev,
                features: {
                  ...prev.features,
                  [key]: value,
                },
              }))
            }
          />
        ))}
      </Card>

      <AppButton
        title="認識結果を確認して投稿文を生成する"
        onPress={() => router.replace('/text-generating')}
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
  notice: {
    color: colors.warning,
    fontSize: 14,
  },
  photo: {
    minHeight: 180,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    color: colors.textMuted,
  },
});