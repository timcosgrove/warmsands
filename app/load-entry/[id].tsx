import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getLoadEntry, getPiece, removeLoadEntry, updateLoadEntry } from '../../src/data/pieces';
import { useData } from '../../src/ui/DataProvider';
import { attempt } from '../../src/ui/errors';
import { useDiscardNotice } from '../../src/ui/useDiscardNotice';
import { colors, common } from '../../src/ui/theme';

export default function LoadEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entryId = Number(id);
  const { sql, changed } = useData();
  const entry = getLoadEntry(sql, entryId);
  const piece = entry ? getPiece(sql, entry.pieceId) : undefined;
  const [mold, setMold] = useState(entry?.mold ?? '');
  const [goal, setGoal] = useState(entry?.goal ?? '');
  const [results, setResults] = useState(entry?.results ?? '');

  const dirty = !!entry && (mold !== entry.mold || goal !== entry.goal || results !== entry.results);
  const allowLeave = useDiscardNotice(dirty);

  if (!entry) {
    return (
      <View style={[common.screen, common.content]}>
        <Text style={common.muted}>Load entry not found.</Text>
      </View>
    );
  }

  const save = () => {
    if (attempt(() => updateLoadEntry(sql, entryId, { mold: mold.trim(), goal, results }))) {
      changed();
      allowLeave();
      router.back();
    }
  };

  const confirmRemove = () => {
    Alert.alert('Remove from firing?', 'The piece is kept; only this load entry is removed. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          if (attempt(() => removeLoadEntry(sql, entryId))) {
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
        <Text style={common.heading}>{piece?.description || 'Untitled piece'}</Text>
        <View>
          <Text style={common.label}>Mold</Text>
          <TextInput style={common.input} value={mold} onChangeText={setMold} />
        </View>
        <View>
          <Text style={common.label}>Goal for this firing</Text>
          <TextInput style={[common.input, { minHeight: 80 }]} value={goal} onChangeText={setGoal} multiline />
        </View>
        <View>
          <Text style={common.label}>Results</Text>
          <TextInput style={[common.input, { minHeight: 120 }]} value={results} onChangeText={setResults} multiline />
        </View>
        <Pressable style={common.button} onPress={save}>
          <Text style={common.buttonText}>Save</Text>
        </Pressable>
        <Pressable style={common.buttonSecondary} onPress={confirmRemove}>
          <Text style={{ color: colors.danger, fontSize: 17, fontWeight: '600' }}>Remove from firing</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
