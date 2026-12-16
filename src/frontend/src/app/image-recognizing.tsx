import { useEffect } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Text, StyleSheet } from 'react-native';

import { Screen, Card } from '../components/ui';
import { colors } from '../constants/theme';

export default function ImageRecognizingScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/recognition-review');
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Screen>
      <Text style={styles.heading}>AI画像認識</Text>

      <Card>
        <ActivityIndicator size="large" color={colors.primary} />

        <Text style={styles.title}>
          写真を分析しています...
        </Text>

        <Text style={styles.description}>
          作品の色彩や形状、模様などを確認しています。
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
    textAlign: 'center',
    color: colors.primary,
  },
  description: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 14,
  },
});