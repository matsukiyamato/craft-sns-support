import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createCraftInfo,
  getCraftInfo,
  saveCraftInfo,
  validateCraftInfo,
} from '../../src/data/craftInfo.ts';

test('工芸品ごとの産地が正しい', () => {
  assert.equal(createCraftInfo('美濃焼').fields[2], '岐阜県');
  assert.equal(createCraftInfo('九谷焼').fields[2], '石川県');
  assert.equal(createCraftInfo('常滑焼').fields[2], '愛知県');
});

test('編集内容を保存できる', () => {
  const info = createCraftInfo('美濃焼');
  info.fields[3] = 'テスト用の概要';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').fields[3],
    'テスト用の概要'
  );
});

test('別の工芸品に編集内容が反映されない', () => {
  const info = createCraftInfo('美濃焼');
  info.fields[3] = '美濃焼の編集内容';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '九谷焼').fields[3],
    ''
  );
});

test('別のユーザーに編集内容が反映されない', () => {
  const info = createCraftInfo('美濃焼');
  info.fields[3] = '個人の編集内容';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userB', '美濃焼').fields[3],
    ''
  );
});

test('200字以内の入力は許可する', () => {
  const info = createCraftInfo('美濃焼');
  info.fields[3] = 'あ'.repeat(200);

  assert.equal(validateCraftInfo(info), true);
});

test('201字の入力は拒否する', () => {
  const info = createCraftInfo('美濃焼');
  info.fields[3] = 'あ'.repeat(201);

  assert.equal(validateCraftInfo(info), false);

  assert.throws(() => {
    saveCraftInfo([], 'userA', '美濃焼', info);
  });
});

test('取得した情報の編集で保存済み情報は変わらない', () => {
  const info = createCraftInfo('美濃焼');
  info.fields[3] = '保存済み';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  const edited = getCraftInfo(entries, 'userA', '美濃焼');
  edited.fields[3] = '編集中';

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').fields[3],
    '保存済み'
  );
});

test('代表画像の模擬登録状態を保存できる', () => {
  const info = createCraftInfo('美濃焼');
  info.representativeImage = 'demo';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').representativeImage,
    'demo'
  );
});
test('代表画像の変更と削除ができる', () => {
  const info = createCraftInfo('美濃焼');
  info.representativeImage = 'demo';

  let entries = saveCraftInfo([], 'userA', '美濃焼', info);

  info.representativeImage = 'demo-alt';
  entries = saveCraftInfo(entries, 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').representativeImage,
    'demo-alt'
  );

  info.representativeImage = null;
  entries = saveCraftInfo(entries, 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').representativeImage,
    null
  );
});

test('読み仮名を編集できる', () => {
  const info = createCraftInfo('美濃焼');
  info.reading = '編集した読み仮名';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').reading,
    '編集した読み仮名'
  );
});

test('種類と様式の説明を編集できる', () => {
  const info = createCraftInfo('美濃焼');
  info.styles[0].description = '編集した説明';

  const entries = saveCraftInfo([], 'userA', '美濃焼', info);

  assert.equal(
    getCraftInfo(entries, 'userA', '美濃焼').styles[0].description,
    '編集した説明'
  );
});

test('種類と様式の合計が200文字を超える場合は拒否する', () => {
  const info = createCraftInfo('美濃焼');
  info.styles[0].description = 'あ'.repeat(200);

  assert.equal(validateCraftInfo(info), false);
});
