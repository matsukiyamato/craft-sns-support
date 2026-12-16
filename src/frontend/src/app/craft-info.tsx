import { ChoiceTabs } from '../components/DesignParts';
import { useState } from 'react';
import { router } from 'expo-router';
import { Text, View, StyleSheet } from 'react-native';

import { Screen, Card, AppButton } from '../components/ui';
import { colors } from '../constants/theme';
import { useDemo } from '../contexts/DemoContext';

const craftData = {
  美濃焼: {
    reading: 'みのやき',
    nameEn: 'Mino Ware',
    region: '岐阜県',
    regionEn: 'Gifu Prefecture',
    styles: ['志野', '織部', '黄瀬戸', '瀬戸黒'],
    stylesEn: ['Shino', 'Oribe', 'Kiseto', 'Setoguro'],
  },
  九谷焼: {
    reading: 'くたにやき',
    nameEn: 'Kutani Ware',
    region: '石川県',
    regionEn: 'Ishikawa Prefecture',
    styles: ['古九谷風', '木米風', '吉田屋風'],
    stylesEn: ['Ko-Kutani', 'Mokubei', 'Yoshidaya'],
  },
  常滑焼: {
    reading: 'とこなめやき',
    nameEn: 'Tokoname Ware',
    region: '愛知県',
    regionEn: 'Aichi Prefecture',
    styles: ['朱泥', '烏泥・黒泥', '自然釉・焼締め'],
    stylesEn: ['Shudei', 'Black Clay', 'Natural Ash'],
  },
};

const groups = [
  {
    title: '基本情報・概要',
    titleEn: 'Basic Information',
    items: [
      [1, '工芸品の名称', 'Craft Name'],
      [2, '都道府県・産地', 'Origin'],
      [3, '工芸品の概要', 'Overview'],
      [4, '代表的な画像', 'Representative Image'],
    ],
  },
  {
    title: '歴史・特徴・種類・技法',
    titleEn: 'History and Techniques',
    items: [
      [5, '歴史', 'History'],
      [6, '特徴', 'Characteristics'],
      [7, '種類・様式', 'Types and Styles'],
      [8, '原材料', 'Materials'],
      [9, '伝統技法・製造方法', 'Traditional Techniques'],
      [10, '釉薬・絵付け・装飾', 'Decoration'],
    ],
  },
  {
    title: '商品・楽しみ方・文化',
    titleEn: 'Products and Culture',
    items: [
      [11, '代表的な商品', 'Products'],
      [12, '使い方・楽しみ方', 'Usage'],
      [13, '取り扱い・手入れ方法', 'Care'],
      [14, '文化的背景', 'Cultural Background'],
      [15, '認定・指定情報', 'Designation'],
    ],
  },
  {
    title: '用語・発信・出典',
    titleEn: 'Glossary and Sources',
    items: [
      [16, '専門用語・用語解説', 'Glossary'],
      [17, '発信キーワード', 'Keywords'],
      [18, '公式サイト・出典', 'Sources'],
    ],
  },
];

export default function CraftInfoScreen() {
  const { profile } = useDemo();

  const craft = profile?.craft ?? '美濃焼';
  const data = craftData[craft];

  const [english, setEnglish] = useState(false);
  const [opened, setOpened] = useState([true, true, false, false]);
  const [selectedStyle, setSelectedStyle] = useState(0);

  function getValue(id: number) {
    if (id === 1) return english ? data.nameEn : craft;
    if (id === 2) return english ? data.regionEn : data.region;

    return english
      ? 'Not verified / Sample information'
      : '詳細情報は登録予定です（仮データ）';
  }

  return (
    <Screen>
      <AppButton
        title="ホームへ戻る"
        secondary
        onPress={() => router.replace('/home')}
      />

      <Text style={styles.heading}>工芸品情報</Text>

      <Card>
        <Text style={styles.notice}>
          プロトタイプ用の仮データです。
        </Text>
        <Text style={styles.heading}>
          {english ? data.nameEn : craft}
        </Text>
        <Text>{data.reading}</Text>
        <Text>情報確認日：未確認</Text>

        <AppButton
          title={english ? '日本語に切り替え' : 'English'}
          secondary
          onPress={() => setEnglish(!english)}
        />
      </Card>

      {groups.map((group, index) => (
        <Card key={group.title}>
          <AppButton
            title={`${english ? group.titleEn : group.title} ${opened[index] ? '−' : '＋'}`}
            secondary
            onPress={() =>
              setOpened((prev) =>
                prev.map((value, i) => i === index ? !value : value)
              )
            }
          />

          {opened[index] && group.items.map(([id, ja, en]) => (
            <View key={id} style={styles.item}>
              <Text style={styles.title}>
                {id}. {english ? en : ja}
              </Text>

              {id === 4 ? (
                <View style={styles.image}>
                  <Text style={styles.description}>
                    代表画像は工房・担当者側で登録予定
                  </Text>
                </View>
              ) : id === 7 ? (
                <>
                  <ChoiceTabs
                    options={english ? data.stylesEn : data.styles}
                    selected={(english ? data.stylesEn : data.styles)[selectedStyle]}
                    onSelect={(name) =>
                      setSelectedStyle(
                        (english ? data.stylesEn : data.styles).indexOf(name)
                      )
                    }
                  />

                  <Text style={styles.description}>
                    {(english ? data.stylesEn : data.styles)[selectedStyle]}
                    {english ? ': Sample description' : 'の説明（仮データ）'}
                  </Text>
                </>
              ) : (
                <Text style={styles.description}>
                  {getValue(Number(id))}
                </Text>
              )}
            </View>
          ))}
        </Card>
      ))}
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
});