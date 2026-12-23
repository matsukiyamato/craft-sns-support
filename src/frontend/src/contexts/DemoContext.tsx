import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

import {
  getCraftInfo,
  saveCraftInfo,
  validateCraftInfo,
} from '../data/craftInfo';

import {
  getUserState,
  updateUserState,
} from '../data/craftHistory';

import type {
  Craft,
  CraftInfo,
  CraftInfoEntry,
} from '../data/craftInfo';

export { crafts } from '../data/craftInfo';
export type { Craft } from '../data/craftInfo';

type Profile = {
  username: string;
  craft: Craft;
};

type DemoContextValue = {
  profile: Profile | null;
  setProfile: (profile: Profile | null) => void;
  craftInfo: CraftInfo;
  changeCraft: (craft: Craft) => void;
  getSelectedCraft: (username: string, fallback: Craft) => Craft;
  updateCraftInfo: (info: CraftInfo) => boolean;
};

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [profile, setCurrentProfile] = useState<Profile | null>(null);

  const [selections, setSelections] =
    useState<Map<string, Craft>>(() => new Map());

  const [craftEntries, setCraftEntries] =
    useState<CraftInfoEntry[]>([]);

  const craftInfo = getCraftInfo(
    craftEntries,
    profile?.username ?? '',
    profile?.craft ?? '美濃焼'
  );

  function setProfile(next: Profile | null) {
    setCurrentProfile(next);

    if (next) {
      setSelections((previous) =>
        updateUserState(
          previous,
          next.username,
          next.craft,
          () => next.craft
        )
      );
    }
  }

  function getSelectedCraft(username: string, fallback: Craft): Craft {
    return getUserState(selections, username, fallback);
  }

  function changeCraft(craft: Craft) {
    if (profile) {
      setProfile({ ...profile, craft });
    }
  }

  function updateCraftInfo(info: CraftInfo): boolean {
    if (!profile || !validateCraftInfo(info)) {
      return false;
    }

    const { username, craft } = profile;

    setCraftEntries((previous) =>
      saveCraftInfo(previous, username, craft, info)
    );

    return true;
  }

  return (
    <DemoContext.Provider
      value={{
        profile,
        setProfile,
        craftInfo,
        changeCraft,
        getSelectedCraft,
        updateCraftInfo,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const context = useContext(DemoContext);

  if (!context) {
    throw new Error('DemoProvider is required');
  }

  return context;
}