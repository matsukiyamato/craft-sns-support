import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  getUserState,
  updateUserState,
  countCraftPosts,
  removeCraftPosts,
} from '../../src/data/craftHistory.ts';

const posts = [
  { id: '1', craft: '美濃焼' },
  { id: '2', craft: '九谷焼' },
  { id: '3', craft: '美濃焼' },
];

test('削除対象の件数を取得できる', () => {
  assert.equal(countCraftPosts(posts, '美濃焼'), 2);
});

test('変更前の工芸品の履歴だけを削除する', () => {
  assert.deepEqual(removeCraftPosts(posts, '美濃焼'), [
    { id: '2', craft: '九谷焼' },
  ]);
});

test('削除処理で元の配列を変更しない', () => {
  removeCraftPosts(posts, '美濃焼');
  assert.equal(posts.length, 3);
});

test('別ユーザーの投稿履歴に影響しない', () => {
  const entries = new Map([
    ['userA', posts],
    ['userB', posts],
  ]);

  const updated = updateUserState(
    entries,
    'userA',
    [],
    (current) => removeCraftPosts(current, '美濃焼')
  );

  assert.equal(getUserState(updated, 'userA', []).length, 1);
  assert.equal(getUserState(updated, 'userB', []).length, 3);
  assert.equal(getUserState(entries, 'userA', []).length, 3);
});

test('未ログインの場合はデータを変更しない', () => {
  const entries = new Map();

  const updated = updateUserState(
    entries,
    undefined,
    [],
    () => posts
  );

  assert.equal(updated, entries);
  assert.equal(updated.size, 0);
});
test('ユーザーごとに工芸品の選択を保持できる', () => {
  let entries = new Map();

  entries = updateUserState(
    entries, 'userA', '美濃焼', () => '九谷焼'
  );

  entries = updateUserState(
    entries, 'userB', '美濃焼', () => '常滑焼'
  );

  assert.equal(
    getUserState(entries, 'userA', '美濃焼'),
    '九谷焼'
  );

  assert.equal(
    getUserState(entries, 'userB', '美濃焼'),
    '常滑焼'
  );
});

test('未登録ユーザーは初期工芸品を取得する', () => {
  assert.equal(
    getUserState(new Map(), 'newUser', '美濃焼'),
    '美濃焼'
  );
});
