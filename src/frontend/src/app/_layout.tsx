import { Stack } from 'expo-router';
import { DemoProvider } from '../contexts/DemoContext';
import { DraftProvider } from '../contexts/DraftContext';

export default function RootLayout() {
  return (
    <DemoProvider>
      <DraftProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </DraftProvider>
    </DemoProvider>
  );
}