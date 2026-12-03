import { FlatList, Pressable, Text, View } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { shouldRemindExport } from '../../src/data/backup';
import { listFirings } from '../../src/data/firings';
import { getMeta } from '../../src/data/meta';
import { useData } from '../../src/ui/DataProvider';
import { describeFiring } from '../../src/ui/FiringPicker';
import { colors, common } from '../../src/ui/theme';

export default function FiringsScreen() {
  const { sql, version } = useData();
  // `version` bumps after every mutation, forcing a re-query.
  const firings = useMemo(() => listFirings(sql), [sql, version]);
  const [remind, setRemind] = useState(() => shouldRemindExport(getMeta(sql), new Date()));
  // Recompute on every focus (the 7-day window can pass without any data change) and after mutations.
  useFocusEffect(
    useCallback(() => {
      setRemind(shouldRemindExport(getMeta(sql), new Date()));
    }, [sql, version]),
  );

  return (
    <View style={common.screen}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={common.content}
        data={firings}
        keyExtractor={(f) => String(f.id)}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {remind ? (
              <Link href="/backup" asChild>
                <Pressable style={[common.card, { borderWidth: 1, borderColor: colors.accent }]}>
                  <Text style={common.body}>You have changes that are not backed up. Tap to export a backup.</Text>
                </Pressable>
              </Link>
            ) : null}
            <Pressable style={common.button} onPress={() => router.push('/firing/new')}>
              <Text style={common.buttonText}>New firing</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={<Text style={common.muted}>No firings yet.</Text>}
        renderItem={({ item }) => (
          <Pressable style={common.card} onPress={() => router.push(`/firing/${item.id}`)}>
            <Text style={common.body}>
              {describeFiring(item)} · {item.pieceCount} {item.pieceCount === 1 ? 'piece' : 'pieces'}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}
