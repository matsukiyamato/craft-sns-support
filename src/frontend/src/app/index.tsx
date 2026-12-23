import { useState } from 'react';
import { router } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';

import { Screen, Card, AppInput, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDemo } from '../contexts/DemoContext';

export default function LoginScreen() {
  const { profile, setProfile, getSelectedCraft } = useDemo();

  const [username, setUsername] = useState(profile?.username ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  function login() {
    if (!username.trim() || !password) {
      setError('ユーザー名とパスワードを入力してください。');
      return;
    }

    const name = username.trim();

    const defaultCraft =
      name === 'kutani_kobo'
        ? '九谷焼'
        : name === 'tokoname_kobo'
          ? '常滑焼'
          : '美濃焼';

    const craft = getSelectedCraft(name, defaultCraft);

    setProfile({ username: name, craft });
    setPassword('');
    setError('');

    router.replace('/home');
  }

  return (
    <Screen>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <View style={styles.potteryNeck} />
          <View style={styles.potteryBody} />
        </View>

        <Text style={styles.brandName}>匠つむぎ</Text>
        <Text style={styles.tagline}>伝統を、もっと身近に。</Text>
        <Text style={styles.description}>
          作品の魅力を、AIで伝える。
        </Text>
      </View>

      <Card>
        <Text style={styles.heading}>ログイン</Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <AppInput
          label="ユーザー名"
          placeholder="ユーザー名を入力"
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

        <AppButton
          title={showPassword ? 'パスワードを非表示' : 'パスワードを表示'}
          secondary
          onPress={() => setShowPassword(!showPassword)}
        />

        <AppButton title="ログイン" onPress={login} />
      </Card>

      <Card>
        <Text style={styles.description}>
          デモ専用画面です。実際のパスワードは入力しないでください。
        </Text>

        <AppButton
          title="デモ用アカウントを入力"
          secondary
          onPress={() => {
            setUsername(profile?.username ?? 'mino_kobo');
            setPassword('demo1234');
            setError('');
          }}
        />
      </Card>

      <Text style={styles.footer}>
        アカウントをお持ちでない方
      </Text>

      <AppButton
        title="新規アカウント登録"
        secondary
        onPress={() => router.replace('/register')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
  },
  logo: {
    width: 72,
    height: 72,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  potteryNeck: {
    width: 26,
    height: 8,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 2,
  },
  potteryBody: {
    width: 40,
    height: 32,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 16,
    borderBottomWidth: 5,
  },
  brandName: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.primary,
  },
  tagline: {
    fontSize: 16,
    color: colors.text,
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
  },
  heading: {
    fontSize: 24,
    fontWeight: '600',
    color: colors.text,
  },
  error: {
    color: colors.error,
  },
  footer: {
    textAlign: 'center',
    color: colors.textMuted,
  },
});