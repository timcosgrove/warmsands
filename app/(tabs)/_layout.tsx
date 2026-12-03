import { Tabs } from 'expo-router';
import { colors } from '../../src/ui/theme';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.accent }}>
      <Tabs.Screen name="index" options={{ title: 'Firings' }} />
      <Tabs.Screen name="pieces" options={{ title: 'Pieces' }} />
      <Tabs.Screen name="backup" options={{ title: 'Backup' }} />
    </Tabs>
  );
}
