export const crafts = [
  '美濃焼',
  '九谷焼',
  '常滑焼',
] as const;

export type Craft = (typeof crafts)[number];

export const MAX_CRAFT_TEXT_LENGTH = 200;

export const editableFields = [
  2, 3, 5, 6, 8, 9, 10, 11,
  12, 13, 14, 15, 16, 17, 18,
] as const;

export type EditableField = (typeof editableFields)[number];

export type CraftStyle = {
  name: string;
  description: string;
};

export type CraftInfo = {
  reading: string;
  fields: Record<EditableField, string>;
  styles: CraftStyle[];
  representativeImage: 'demo' | 'demo-alt' | null;
};

export type CraftInfoEntry = {
  username: string;
  craft: Craft;
  info: CraftInfo;
};

const baseData = {
  美濃焼: {
    reading: 'みのやき',
    region: '岐阜県',
    styles: ['志野', '織部', '黄瀬戸', '瀬戸黒'],
  },
  九谷焼: {
    reading: 'くたにやき',
    region: '石川県',
    styles: ['古九谷風', '木米風', '吉田屋風'],
  },
  常滑焼: {
    reading: 'とこなめやき',
    region: '愛知県',
    styles: ['朱泥', '烏泥・黒泥', '自然釉・焼締め'],
  },
} as const;

export function createCraftInfo(craft: Craft): CraftInfo {
  const base = baseData[craft];

  return {
    reading: base.reading,

    fields: {
      2: base.region,
      3: '',
      5: '',
      6: '',
      8: '',
      9: '',
      10: '',
      11: '',
      12: '',
      13: '',
      14: '',
      15: '',
      16: '',
      17: '',
      18: '',
    },

    styles: base.styles.map((name) => ({
      name,
      description: '',
    })),

    representativeImage: null,
  };
}

export function cloneCraftInfo(info: CraftInfo): CraftInfo {
  return {
    ...info,
    fields: { ...info.fields },
    styles: info.styles.map((style) => ({ ...style })),
  };
}

export function countCharacters(value: string): number {
  return Array.from(value).length;
}

export function validateCraftInfo(
  info: CraftInfo
): boolean {
  const texts = [
    info.reading,
    ...editableFields.map((key) => info.fields[key]),
    ...info.styles.flatMap((style) => [
      style.name,
      style.description,
    ]),
  ];

  const stylesText = info.styles
    .map((style) => style.name + style.description)
    .join('');

  return (
    texts.every(
      (value) =>
        countCharacters(value) <= MAX_CRAFT_TEXT_LENGTH
        && !value.includes('\0')
    )
    && countCharacters(stylesText) <= MAX_CRAFT_TEXT_LENGTH
  );
}

export function getCraftInfo(
  entries: CraftInfoEntry[],
  username: string,
  craft: Craft
): CraftInfo {
  const found = entries.find(
    (entry) =>
      entry.username === username && entry.craft === craft
  );

  return found
    ? cloneCraftInfo(found.info)
    : createCraftInfo(craft);
}

export function saveCraftInfo(
  entries: CraftInfoEntry[],
  username: string,
  craft: Craft,
  info: CraftInfo
): CraftInfoEntry[] {
  if (!validateCraftInfo(info)) {
    throw new Error('工芸品情報の入力内容が不正です。');
  }

  return [
    ...entries.filter(
      (entry) =>
        !(entry.username === username && entry.craft === craft)
    ),
    {
      username,
      craft,
      info: cloneCraftInfo(info),
    },
  ];
}