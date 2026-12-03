import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { addPieceToFiring, createPieceInFiring, listPiecesForPicker } from '../../../src/data/pieces';
import type { PieceSummary } from '../../../src/data/types';
import { useData } from '../../../src/ui/DataProvider';
import { fireDates } from '../../../src/ui/format';
import { attempt } from '../../../src/ui/errors';
import { useDiscardNotice } from '../../../src/ui/useDiscardNotice';
import { cleanList, StringListEditor } from '../../../src/ui/StringListEditor';
import { colors, common } from '../../../src/ui/theme';

type Mode = 'existing' | 'new';

export default function AddPieceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const firingId = Number(id);
  const { sql, version, changed } = useData();
  const [mode, setMode] = useState<Mode>('existing');
  const [picked, setPicked] = useState<PieceSummary | null>(null);
  const [description, setDescription] = useState('');
  const [glass, setGlass] = useState<string[]>([]);
  const [mold, setMold] = useState('');
  const [goal, setGoal] = useState('');

  const pieces = useMemo(() => listPiecesForPicker(sql, firingId), [sql, firingId, version]);

  const dirty =
    picked !== null || description !== '' || cleanList(glass).length > 0 || mold !== '' || goal !== '';
  const allowLeave = useDiscardNotice(dirty);

  const canSave = mode === 'existing' ? picked !== null : description.trim() !== '';

  const save = () => {
    if (!canSave) return;
    const entry = { mold: mold.trim(), goal: goal.trim(), results: '' };
    const ok = attempt(() => {
      if (mode === 'existing' && picked) addPieceToFiring(sql, firingId, picked.id, entry);
      else createPieceInFiring(sql, firingId, { description: description.trim(), glass: cleanList(glass) }, entry);
    });
    if (ok) {
      changed();
      allowLeave();
      router.back();
    }
  };

  const showFields = mode === 'new' || picked !== null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={common.screen} contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['existing', 'new'] as const).map((m) => (
            <Pressable
              key={m}
              style={[mode === m ? common.button : common.buttonSecondary, { flex: 1 }]}
              onPress={() => setMode(m)}
            >
              <Text style={mode === m ? common.buttonText : common.buttonSecondaryText}>
                {m === 'existing' ? 'Existing' : 'New'}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'existing' ? (
          <View style={{ gap: 8 }}>
            {pieces.length === 0 ? <Text style={common.muted}>No other pieces available. Use New.</Text> : null}
            {pieces.map((p) => (
              <Pressable
                key={p.id}
                style={[common.card, picked?.id === p.id && { borderWidth: 2, borderColor: colors.accent }]}
                onPress={() => setPicked(p)}
              >
                <Text style={common.body}>{p.description || 'Untitled piece'}</Text>
                <Text style={common.muted}>{fireDates(p)}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <>
            <View>
              <Text style={common.label}>Description</Text>
              <TextInput style={common.input} value={description} onChangeText={setDescription} />
            </View>
            <StringListEditor label="Glass" values={glass} onChange={setGlass} addLabel="Add glass" />
          </>
        )}

        {showFields ? (
          <>
            <View>
              <Text style={common.label}>Mold</Text>
              <TextInput style={common.input} value={mold} onChangeText={setMold} />
            </View>
            <View>
              <Text style={common.label}>Goal for this firing</Text>
              <TextInput style={[common.input, { minHeight: 80 }]} value={goal} onChangeText={setGoal} multiline />
            </View>
          </>
        ) : null}

        <Pressable style={[common.button, !canSave && common.disabled]} disabled={!canSave} onPress={save}>
          <Text style={common.buttonText}>Add to firing</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
