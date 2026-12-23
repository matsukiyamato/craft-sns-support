import { useDemo } from './DemoContext';
import { getUserState, updateUserState } from '../data/craftHistory';
import { createContext, useContext, useState } from 'react';
import type { ReactNode, Dispatch, SetStateAction } from 'react';

export type Sns = 'Instagram' | 'Facebook';
export type SnsTarget = Sns | '両方';
export type Language = '日本語' | 'English' | '日英併記';

export type PostText = {
  ja: string;
  en: string;
  jaTags: string;
  enTags: string;
  language: Language;
};

export type Draft = {
  hasPhoto: boolean;
  summary: string;
  sns: SnsTarget;
  consents: boolean[];
  features: {
    object: string;
    colors: string;
    shape: string;
    pattern: string;
    texture: string;
  };
  posts: Record<Sns, PostText>;
};

export type SavedPost = {
  id: string;
  savedAt: string;
  craft: string;
  draft: Draft;
};

function emptyPost(): PostText {
  return {
    ja: '',
    en: '',
    jaTags: '',
    enTags: '',
    language: '日本語',
  };
}

export function getTargets(target: SnsTarget): Sns[] {
  return target === '両方'
    ? ['Instagram', 'Facebook']
    : [target];
}

export function makeMockPost(draft: Draft, craft: string): PostText {
  return {
    ja: `${craft}の魅力を日々の暮らしに。${draft.features.colors}の色彩が印象的な${draft.features.object}です。${draft.summary}`,
    en: '',
    jaTags: `#${craft} #伝統工芸 #陶器`,
    enTags: '',
    language: '日本語',
  };
}

export function createDraft(): Draft {
  return {
    hasPhoto: false,
    summary: '',
    sns: 'Instagram',
    consents: [false, false, false, false],
    features: {
      object: '茶碗',
      colors: '白・青',
      shape: '丸型',
      pattern: '線模様',
      texture: 'なめらか',
    },
    posts: {
      Instagram: emptyPost(),
      Facebook: emptyPost(),
    },
  };
}

type DraftContextValue = {
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  savedPosts: SavedPost[];
  setSavedPosts: Dispatch<SetStateAction<SavedPost[]>>;
};

const DraftContext = createContext<DraftContextValue | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const { profile } = useDemo();
  const username = profile?.username;

  type UserDraftState = {
    draft: Draft;
    savedPosts: SavedPost[];
  };

  const [fallback] = useState<UserDraftState>(() => ({
    draft: createDraft(),
    savedPosts: [],
  }));

  const [entries, setEntries] =
    useState<Map<string, UserDraftState>>(() => new Map());

  const { draft, savedPosts } =
    getUserState(entries, username, fallback);

  const setDraft: Dispatch<SetStateAction<Draft>> = (action) => {
    setEntries((previous) =>
      updateUserState(previous, username, fallback, (current) => ({
        ...current,
        draft: typeof action === 'function'
          ? action(current.draft)
          : action,
      }))
    );
  };

  const setSavedPosts: Dispatch<SetStateAction<SavedPost[]>> = (action) => {
    setEntries((previous) =>
      updateUserState(previous, username, fallback, (current) => ({
        ...current,
        savedPosts: typeof action === 'function'
          ? action(current.savedPosts)
          : action,
      }))
    );
  };

  return (
    <DraftContext.Provider
      value={{ draft, setDraft, savedPosts, setSavedPosts }}
    >
      {children}
    </DraftContext.Provider>
  );
}

export function useDraft() {
  const context = useContext(DraftContext);

  if (!context) {
    throw new Error('DraftProvider is required');
  }

  return context;
}