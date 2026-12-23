export function getUserState<T>(
  entries: Map<string, T>,
  username: string | undefined,
  fallback: T
): T {
  return username
    ? entries.get(username) ?? fallback
    : fallback;
}

export function updateUserState<T>(
  entries: Map<string, T>,
  username: string | undefined,
  fallback: T,
  update: (current: T) => T
): Map<string, T> {
  if (!username) return entries;

  const current = getUserState(
    entries,
    username,
    fallback
  );

  const next = new Map(entries);
  next.set(username, update(current));

  return next;
}

export function countCraftPosts<T extends { craft: string }>(
  posts: T[],
  craft: string
): number {
  return posts.filter((post) => post.craft === craft).length;
}

export function removeCraftPosts<T extends { craft: string }>(
  posts: T[],
  craft: string
): T[] {
  return posts.filter((post) => post.craft !== craft);
}