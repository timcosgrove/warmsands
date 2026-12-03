import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DataProvider } from '../src/ui/DataProvider';

export default function RootLayout() {
  return (
    <DataProvider>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="firing/new" options={{ title: 'New firing' }} />
        <Stack.Screen name="firing/[id]/index" options={{ title: 'Firing' }} />
        <Stack.Screen name="firing/[id]/edit" options={{ title: 'Edit firing' }} />
      </Stack>
    </DataProvider>
  );
}
