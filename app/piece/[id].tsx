import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { deletePiece, getPiece, getPieceHistory, updatePiece } from '../../src/data/pieces';
import { useData } from '../../src/ui/DataProvider';
import { attempt } from '../../src/ui/errors';
import { useDiscardNotice } from '../../src/ui/useDiscardNotice';
import { cleanList, StringListEditor } from '../../src/ui/StringListEditor';
import { colors, common } from '../../src/ui/theme';

export default function PieceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pieceId = Number(id);
  const { sql, version, changed } = useData();
  const piece = useMemo(() => getPiece(sql, pieceId), [sql, pieceId, version]);
  const history = useMemo(() => getPieceHistory(sql, pieceId), [sql, pieceId, version]);
  const [description, setDescription] = useState(piece?.description ?? '');
  const [glass, setGlass] = useState<string[]>(piece?.glass ?? []);

  const dirty =
    !!piece && (description.trim() !== piece.description || JSON.stringify(cleanList(glass)) !== JSON.stringify(piece.glass));
  const allowLeave = useDiscardNotice(dirty);

  if (!piece) {
    return (
      <View style={[common.screen, common.content]}>
        <Text style={common.muted}>Piece not found.</Text>
      </View>
    );
  }

  const save = () => {
    if (attempt(() => updatePiece(sql, pieceId, { description: description.trim(), glass: cleanList(glass) }))) {
      changed();
      allowLeave();
      router.back();
    }
  };

  const confirmDelete = () => {
    const n = history.length;
    const what =
      n === 0
        ? 'This piece is not in any firing.'
        : `It will be removed from ${n} ${n === 1 ? 'firing' : 'firings'}.`;
    Alert.alert('Delete this piece?', `${what} This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (attempt(() => deletePiece(sql, pieceId))) {
            allowLeave();
            router.back();
            changed();
          }
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={common.screen} contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={common.label}>Description</Text>
          <TextInput style={common.input} value={description} onChangeText={setDescription} />
        </View>
        <StringListEditor label="Glass" values={glass} onChange={setGlass} addLabel="Add glass" />
        <Pressable style={common.button} onPress={save}>
          <Text style={common.buttonText}>Save</Text>
        </Pressable>

        <Text style={common.heading}>History</Text>
        {history.length === 0 ? <Text style={common.muted}>Not fired yet.</Text> : null}
        {history.map((h) => (
          <Pressable key={h.id} style={common.card} onPress={() => router.push(`/firing/${h.firingId}`)}>
            <Text style={common.body}>
              {h.firingDate} · {h.scheduleName || 'Untitled schedule'}
            </Text>
            {h.kiln ? <Text style={common.muted}>Kiln: {h.kiln}</Text> : null}
            {h.mold ? <Text style={common.muted}>Mold: {h.mold}</Text> : null}
            {h.goal ? <Text style={common.muted}>Goal: {h.goal}</Text> : null}
            <Text style={common.muted}>{h.results ? `Results: ${h.results}` : 'no results yet'}</Text>
          </Pressable>
        ))}

        <Pressable style={common.buttonSecondary} onPress={confirmDelete}>
          <Text style={{ color: colors.danger, fontSize: 17, fontWeight: '600' }}>Delete piece</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
