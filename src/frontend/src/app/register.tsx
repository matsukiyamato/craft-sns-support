import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, StyleSheet } from 'react-native';

import { Screen, Card, AppInput, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { crafts, useDemo } from '../contexts/DemoContext';
import type { Craft } from '../contexts/DemoContext';

export default function RegisterScreen() {
  const { setProfile } = useDemo();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [craft, setCraft] = useState<Craft | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  function register() {
    if (!username.trim() || !password || !confirmPassword) {
      setError('すべての必須項目を入力してください。');
      return;
    }

    if (password !== confirmPassword) {
      setError('パスワードが一致していません。');
      return;
    }

    if (!craft) {
      setError('担当する伝統工芸品を選択してください。');
      return;
    }

    setProfile({ username: username.trim(), craft });
    setPassword('');
    setConfirmPassword('');

    router.replace('/');
  }

  return (
    <Screen>
      <AppButton
        title="戻る"
        secondary
        onPress={() => router.replace('/')}
      />

      <Text style={styles.heading}>新規アカウント登録</Text>

      <Card>
        <Text style={styles.description}>
          デモ用の情報を入力してください。
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <AppInput
          label="ユーザー名"
          placeholder="例：tokoname_kobo"
          value={username}
          autoCapitalize="none"
          onChangeText={setUsername}
        />

        <AppInput
          label="パスワード"
          placeholder="パスワードを入力"
          value={password}
          secureTextEntry={!showPassword}
          onChangeText={setPassword}
        />

        <AppInput
          label="パスワード（確認）"
          placeholder="同じパスワードを再入力"
          value={confirmPassword}
          secureTextEntry={!showPassword}
          onChangeText={setConfirmPassword}
        />

        <AppButton
          title={showPassword ? 'パスワードを非表示' : 'パスワードを表示'}
          secondary
          onPress={() => setShowPassword(!showPassword)}
        />

        <Text style={styles.label}>担当する伝統工芸品（必須）</Text>

        <Text style={styles.description}>
          選択した工芸品がホーム画面に反映されます。
        </Text>

        {crafts.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityState={{ checked: craft === item }}
            onPress={() => setCraft(item)}
            style={[
              styles.option,
              craft === item && styles.selected,
            ]}
          >
            <Text style={styles.optionText}>{item}</Text>
            <Text style={styles.optionText}>
              {craft === item ? '●' : '○'}
            </Text>
          </Pressable>
        ))}

        <AppButton title="アカウントを登録する" onPress={register} />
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
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
  },
  option: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  optionText: {
    fontSize: 16,
    color: colors.primary,
  },
  error: {
    color: colors.error,
  },
});