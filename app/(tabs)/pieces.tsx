import { useMemo } from 'react';
import { FlatList, Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import { listPieces } from '../../src/data/pieces';
import { useData } from '../../src/ui/DataProvider';
import { fireDates } from '../../src/ui/format';
import { common } from '../../src/ui/theme';

export default function PiecesScreen() {
  const { sql, version } = useData();
  const pieces = useMemo(() => listPieces(sql), [sql, version]);
  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      style={common.screen}
      contentContainerStyle={common.content}
      data={pieces}
      keyExtractor={(p) => String(p.id)}
      ListEmptyComponent={<Text style={common.muted}>No pieces yet. Add one from a firing.</Text>}
      renderItem={({ item }) => (
        <Pressable style={common.card} onPress={() => router.push(`/piece/${item.id}`)}>
          <Text style={common.body}>{item.description || 'Untitled piece'}</Text>
          <Text style={common.muted}>{fireDates(item)}</Text>
        </Pressable>
      )}
    />
  );
}
