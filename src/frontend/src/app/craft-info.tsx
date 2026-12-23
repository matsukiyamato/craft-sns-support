import { useState } from 'react';
import { router } from 'expo-router';
import { Text, TextInput, View, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDemo } from '../contexts/DemoContext';
import {
  cloneCraftInfo,
  countCharacters,
  validateCraftInfo,
  MAX_CRAFT_TEXT_LENGTH,
} from '../data/craftInfo';
import type { CraftInfo } from '../data/craftInfo';

const groups = [
  {
    title: '基本情報・概要',
    items: [
      [1, '工芸品の名称'],
      [2, '都道府県・産地'],
      [3, '工芸品の概要'],
      [4, '代表的な画像'],
    ],
  },
  {
    title: '歴史・特徴・種類・技法',
    items: [
      [5, '歴史'],
      [6, '特徴'],
      [7, '種類・様式'],
      [8, '原材料'],
      [9, '伝統技法・製造方法'],
      [10, '釉薬・絵付け・装飾'],
    ],
  },
  {
    title: '商品・楽しみ方・文化',
    items: [
      [11, '代表的な商品'],
      [12, '使い方・楽しみ方'],
      [13, '取り扱い・手入れ方法'],
      [14, '文化的背景'],
      [15, '認定・指定情報'],
    ],
  },
  {
    title: '用語・発信・出典',
    items: [
      [16, '専門用語・用語解説'],
      [17, '発信キーワード'],
      [18, '公式サイト・出典'],
    ],
  },
] as const;

type FieldProps = {
  label: string;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
};

function EditableText({
  label,
  value,
  editing,
  onChange,
}: FieldProps) {
  const count = countCharacters(value);

  if (!editing) {
    return (
      <Text style={styles.description}>
        {value.trim() || '未登録'}
      </Text>
    );
  }

  return (
    <>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        multiline
        placeholder="内容を入力してください"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
      />

      <Text style={
        count > MAX_CRAFT_TEXT_LENGTH
          ? styles.error
          : styles.description
      }>
        {count} / {MAX_CRAFT_TEXT_LENGTH}文字
      </Text>
    </>
  );
}

export default function CraftInfoScreen() {
  const { profile, craftInfo, updateCraftInfo } = useDemo();

  const craft = profile?.craft ?? '美濃焼';

  const [draft, setDraft] = useState<CraftInfo | null>(null);
  const [opened, setOpened] = useState([true, true, false, false]);
  const [selectedStyle, setSelectedStyle] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const editing = draft !== null;
  const data = draft ?? craftInfo;

  function edit() {
    setDraft(cloneCraftInfo(craftInfo));
    setMessage('');
    setError('');
  }

  function cancel() {
    setDraft(null);
    setError('');
    setMessage('編集をキャンセルしました。');
  }

  function save() {
    if (!draft || !validateCraftInfo(draft)) {
      setError('文字数または入力内容を確認してください。');
      return;
    }

    if (!updateCraftInfo(draft)) {
      setError('保存できませんでした。');
      return;
    }

    setDraft(null);
    setError('');
    setMessage('工芸品情報を保存しました。');
  }

  function changeImage() {
    setDraft((previous) => previous ? {
      ...previous,
      representativeImage:
        previous.representativeImage === 'demo'
          ? 'demo-alt'
          : 'demo',
    } : previous);
  }

  const currentStyle = data.styles[selectedStyle];

  const styleCount = countCharacters(
    data.styles.map((item) =>
      item.name + item.description
    ).join('')
  );

  return (
    <Screen>
      <AppButton
        title="ホームへ戻る"
        secondary
        disabled={editing}
        onPress={() => router.replace('/home')}
      />

      <Text style={styles.heading}>工芸品情報</Text>

      <Card>
        <Text style={styles.notice}>
          デモ用の情報です。公式確認済みの情報ではありません。
        </Text>

        <Text style={styles.heading}>{craft}</Text>

        <Text style={styles.title}>読み仮名</Text>

        <EditableText
          label="読み仮名"
          value={data.reading}
          editing={editing}
          onChange={(value) =>
            setDraft((previous) =>
              previous ? { ...previous, reading: value } : previous
            )
          }
        />

        {!editing && (
          <AppButton
            title="工芸品情報を編集する"
            disabled={!profile}
            onPress={edit}
          />
        )}

        {message ? (
          <Text style={styles.success}>{message}</Text>
        ) : null}
      </Card>

      {groups.map((group, index) => (
        <Card key={group.title}>
          <AppButton
            title={`${group.title} ${opened[index] ? '−' : '＋'}`}
            secondary
            onPress={() =>
              setOpened((previous) =>
                previous.map((value, i) =>
                  i === index ? !value : value
                )
              )
            }
          />

          {opened[index] && group.items.map(([id, label]) => (
            <View key={id} style={styles.item}>
              <Text style={styles.title}>
                {id}. {label}
              </Text>

              {id === 1 ? (
                <>
                  <Text>{craft}</Text>
                  <Text style={styles.description}>
                    名称はホーム画面から変更できます。
                  </Text>
                </>
              ) : id === 4 ? (
                <>
                  <View style={[
                    styles.image,
                    data.representativeImage === 'demo'
                      ? styles.imageA
                      : data.representativeImage === 'demo-alt'
                        ? styles.imageB
                        : undefined,
                  ]}>
                    <Text style={styles.description}>
                      {data.representativeImage === 'demo'
                        ? 'デモ画像 A'
                        : data.representativeImage === 'demo-alt'
                          ? 'デモ画像 B'
                          : '代表画像は未登録です'}
                    </Text>
                  </View>

                  {editing && (
                    <>
                      <AppButton
                        title={data.representativeImage
                          ? 'デモ画像を変更する'
                          : 'デモ画像を登録する'}
                        secondary
                        onPress={changeImage}
                      />

                      <AppButton
                        title="代表画像を削除する"
                        secondary
                        disabled={!data.representativeImage}
                        onPress={() =>
                          setDraft((previous) => previous ? {
                            ...previous,
                            representativeImage: null,
                          } : previous)
                        }
                      />

                      <Text style={styles.description}>
                        画像の変更は保存時に確定します。
                      </Text>
                    </>
                  )}
                </>
              ) : id === 7 ? (
                <>
                  {data.styles.map((item, styleIndex) => (
                    <AppButton
                      key={styleIndex}
                      title={item.name || '名称未登録'}
                      secondary={selectedStyle !== styleIndex}
                      onPress={() => setSelectedStyle(styleIndex)}
                    />
                  ))}

                  {currentStyle && (
                    <>
                      {editing && (
                        <EditableText
                          label="様式の名称"
                          value={currentStyle.name}
                          editing={true}
                          onChange={(value) =>
                            setDraft((previous) => previous ? {
                              ...previous,
                              styles: previous.styles.map((item, i) =>
                                i === selectedStyle
                                  ? { ...item, name: value }
                                  : item
                              ),
                            } : previous)
                          }
                        />
                      )}

                      <EditableText
                        label="様式の説明"
                        value={currentStyle.description}
                        editing={editing}
                        onChange={(value) =>
                          setDraft((previous) => previous ? {
                            ...previous,
                            styles: previous.styles.map((item, i) =>
                              i === selectedStyle
                                ? { ...item, description: value }
                                : item
                            ),
                          } : previous)
                        }
                      />
                    </>
                  )}

                  {editing && (
                    <Text style={
                      styleCount > MAX_CRAFT_TEXT_LENGTH
                        ? styles.error
                        : styles.description
                    }>
                      種類・様式の合計：{styleCount} / 200文字
                    </Text>
                  )}
                </>
              ) : (
                <EditableText
                  label={label}
                  value={data.fields[id]}
                  editing={editing}
                  onChange={(value) =>
                    setDraft((previous) => previous ? {
                      ...previous,
                      fields: {
                        ...previous.fields,
                        [id]: value,
                      },
                    } : previous)
                  }
                />
              )}
            </View>
          ))}
        </Card>
      ))}

      {editing && (
        <Card>
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}

          <AppButton
            title="編集内容を保存する"
            onPress={save}
          />

          <AppButton
            title="編集をキャンセルする"
            secondary
            onPress={cancel}
          />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  notice: {
    color: colors.warning,
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 22,
  },
  item: {
    gap: 8,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  input: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    textAlignVertical: 'top',
  },
  image: {
    minHeight: 140,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  imageA: {
    backgroundColor: '#E1E9F2',
  },
  imageB: {
    backgroundColor: '#E4F0E5',
  },
  error: {
    color: colors.error,
    fontSize: 14,
  },
  success: {
    color: colors.success,
  },
});