import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  deleteFiring,
  getFiring,
  linkFirings,
  listFirings,
  listRelatedFirings,
  unlinkFirings,
} from '../../../src/data/firings';
import { listLoadEntriesForFiring } from '../../../src/data/pieces';
import { formatHold } from '../../../src/data/schedule';
import type { Segment } from '../../../src/data/types';
import { useData } from '../../../src/ui/DataProvider';
import { attempt } from '../../../src/ui/errors';
import { describeFiring, FiringPicker } from '../../../src/ui/FiringPicker';
import { colors, common } from '../../../src/ui/theme';

function describeSegment(s: Segment, unit: string): string {
  const rate = s.rate === 'AFAP' ? 'AFAP' : `${s.rate}°/hr`;
  return `${rate} → ${s.target}°${unit} hold ${formatHold(s.holdMinutes)}`;
}

export default function FiringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const firingId = Number(id);
  const { sql, version, changed } = useData();
  const [picking, setPicking] = useState(false);

  const data = useMemo(
    () => ({
      firing: getFiring(sql, firingId),
      related: listRelatedFirings(sql, firingId),
      entries: listLoadEntriesForFiring(sql, firingId),
    }),
    [sql, firingId, version],
  );
  const { firing, related, entries } = data;

  if (!firing) {
    return (
      <View style={[common.screen, common.content]}>
        <Text style={common.muted}>Firing not found.</Text>
      </View>
    );
  }

  const candidates = picking
    ? listFirings(sql).filter((f) => f.id !== firingId && !related.some((r) => r.id === f.id))
    : [];

  const confirmDelete = () => {
    const n = entries.length;
    const what =
      n === 0
        ? 'This firing has no load entries.'
        : `This also removes ${n} load ${n === 1 ? 'entry' : 'entries'}. Pieces themselves are kept.`;
    Alert.alert('Delete this firing?', `${what} This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (!attempt(() => deleteFiring(sql, firingId))) return;
          router.back();
          changed();
        },
      },
    ]);
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={common.screen} contentContainerStyle={common.content}>
      <View style={common.card}>
        <Text style={common.heading}>{firing.schedule.name || 'Untitled schedule'}</Text>
        <Text style={common.body}>{firing.startTime ? `${firing.date} ${firing.startTime}` : firing.date}</Text>
        {firing.kiln ? <Text style={common.muted}>Kiln: {firing.kiln}</Text> : null}
      </View>

      <View style={common.card}>
        <Text style={common.label}>Schedule (°{firing.schedule.unit})</Text>
        {firing.schedule.segments.length === 0 ? <Text style={common.muted}>No segments</Text> : null}
        {firing.schedule.segments.map((s, i) => (
          <Text key={i} style={common.body}>
            {i + 1}. {describeSegment(s, firing.schedule.unit)}
          </Text>
        ))}
      </View>

      {firing.notes ? (
        <View style={common.card}>
          <Text style={common.label}>Notes</Text>
          <Text style={common.body}>{firing.notes}</Text>
        </View>
      ) : null}

      <Text style={common.heading}>Load</Text>
      {entries.length === 0 ? <Text style={common.muted}>Nothing loaded yet.</Text> : null}
      {entries.map((e) => (
        <Pressable key={e.id} style={common.card} onPress={() => router.push(`/load-entry/${e.id}`)}>
          <Text style={common.body}>{e.pieceDescription}</Text>
          {e.mold ? <Text style={common.muted}>Mold: {e.mold}</Text> : null}
          {e.goal ? <Text style={common.muted}>Goal: {e.goal}</Text> : null}
          <Text style={common.muted}>{e.results ? `Results: ${e.results}` : 'no results yet'}</Text>
        </Pressable>
      ))}
      <Pressable style={common.button} onPress={() => router.push(`/firing/${firingId}/add-piece`)}>
        <Text style={common.buttonText}>Add piece</Text>
      </Pressable>

      <Text style={common.heading}>Related firings</Text>
      {related.length === 0 ? <Text style={common.muted}>None linked.</Text> : null}
      {related.map((r) => (
        <View key={r.id} style={[common.card, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <Pressable style={{ flex: 1 }} onPress={() => router.push(`/firing/${r.id}`)}>
            <Text style={common.body}>{describeFiring(r)}</Text>
          </Pressable>
          <Pressable
            hitSlop={10}
            accessibilityLabel="Unlink firing"
            onPress={() => {
              if (attempt(() => unlinkFirings(sql, firingId, r.id))) changed();
            }}
          >
            <Text style={{ color: colors.danger, fontSize: 15 }}>Remove</Text>
          </Pressable>
        </View>
      ))}
      <Pressable style={common.buttonSecondary} onPress={() => setPicking(true)}>
        <Text style={common.buttonSecondaryText}>Link a firing</Text>
      </Pressable>

      <Pressable style={common.buttonSecondary} onPress={() => router.push(`/firing/${firingId}/edit`)}>
        <Text style={common.buttonSecondaryText}>Edit</Text>
      </Pressable>
      <Pressable style={common.buttonSecondary} onPress={confirmDelete}>
        <Text style={{ color: colors.danger, fontSize: 17, fontWeight: '600' }}>Delete firing</Text>
      </Pressable>

      <FiringPicker
        visible={picking}
        title="Link a related firing"
        firings={candidates}
        onClose={() => setPicking(false)}
        onPick={(f) => {
          if (!attempt(() => linkFirings(sql, firingId, f.id))) return;
          changed();
          setPicking(false);
        }}
      />
    </ScrollView>
  );
}
