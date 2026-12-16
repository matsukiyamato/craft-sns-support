import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export const crafts = ['美濃焼', '九谷焼', '常滑焼'] as const;

export type Craft = (typeof crafts)[number];

type Profile = {
  username: string;
  craft: Craft;
};

type DemoContextValue = {
  profile: Profile | null;
  setProfile: (profile: Profile) => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);

  return (
    <DemoContext.Provider value={{ profile, setProfile }}>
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