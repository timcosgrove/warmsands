import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DataProvider } from '../src/ui/DataProvider';
import { ToastProvider } from '../src/ui/Toast';

export default function RootLayout() {
  return (
    <DataProvider>
      <ToastProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerBackTitle: 'Firings' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Firings' }} />
          <Stack.Screen name="firing/new" options={{ title: 'New firing' }} />
          <Stack.Screen name="firing/[id]/index" options={{ title: 'Firing' }} />
          <Stack.Screen name="firing/[id]/edit" options={{ title: 'Edit firing' }} />
          <Stack.Screen name="firing/[id]/add-piece" options={{ title: 'Add piece' }} />
          <Stack.Screen name="load-entry/[id]" options={{ title: 'Load entry' }} />
          <Stack.Screen name="piece/[id]" options={{ title: 'Piece' }} />
        </Stack>
      </ToastProvider>
    </DataProvider>
  );
}
