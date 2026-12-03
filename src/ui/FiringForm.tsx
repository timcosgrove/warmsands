import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { FiringInput } from '../data/firings';
import { attempt } from './errors';
import { useDiscardNotice } from './useDiscardNotice';
import { copyScheduleFrom, listFirings } from '../data/firings';
import { nowHHMM, parseStartTime } from '../data/startTime';
import { formatSegment, isBlankSegmentInput, parseSegmentInput, type SegmentInput } from '../data/schedule';
import type { Segment, Unit } from '../data/types';
import { useData } from './DataProvider';
import { FiringPicker } from './FiringPicker';
import { SegmentEditor } from './SegmentEditor';
import { colors, common } from './theme';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayIso(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function isRealDate(s: string): boolean {
  if (!ISO_DATE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

interface Props {
  initial?: FiringInput;
  /** Offers "Copy schedule from earlier firing" (new firings only). */
  allowCopy?: boolean;
  submitLabel: string;
  /** Call `allowLeave` after a successful save, before navigating away, to skip the "Edits discarded" notice. */
  onSubmit(input: FiringInput, allowLeave: () => void): void;
}

export function FiringForm({ initial, allowCopy, submitLabel, onSubmit }: Props) {
  const { sql } = useData();
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [startTime, setStartTime] = useState(initial?.startTime ?? '');
  const [kiln, setKiln] = useState(initial?.kiln ?? '');
  const [name, setName] = useState(initial?.schedule.name ?? '');
  const [unit, setUnit] = useState<Unit>(initial?.schedule.unit ?? 'F');
  const [rows, setRows] = useState<SegmentInput[]>(() => (initial?.schedule.segments ?? []).map(formatSegment));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [picking, setPicking] = useState(false);

  const snapshot = JSON.stringify([date, startTime, kiln, name, unit, rows, notes]);
  const [initialSnapshot] = useState(snapshot);
  const allowLeave = useDiscardNotice(snapshot !== initialSnapshot);

  // Untouched blank rows are ignored for validation and dropped on save.
  const parsed = rows.filter((r) => !isBlankSegmentInput(r)).map(parseSegmentInput);
  const dateOk = isRealDate(date);
  const start = parseStartTime(startTime);
  const canSave = dateOk && start.ok && parsed.every((p) => p.ok);
  const earlier = useMemo(() => (picking ? listFirings(sql) : []), [picking, sql]);

  const save = () => {
    if (!canSave || !start.ok) return;
    const segments = parsed.map((p) => (p.ok ? p.segment : null)).filter((s): s is Segment => s !== null);
    onSubmit({ date, startTime: start.value, kiln: kiln.trim(), schedule: { name: name.trim(), unit, segments }, notes }, allowLeave);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={common.screen} contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={common.label}>Date (YYYY-MM-DD)</Text>
          <TextInput
            style={[common.input, !dateOk ? common.inputError : null]}
            value={date}
            onChangeText={setDate}
            keyboardType="numbers-and-punctuation"
            autoCorrect={false}
          />
          {!dateOk ? <Text style={common.error}>Enter a date like 2026-11-01</Text> : null}
        </View>
        <View>
          <Text style={common.label}>Start time (HH:MM, optional)</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              style={[common.input, { flex: 1 }, !start.ok ? common.inputError : null]}
              value={startTime}
              onChangeText={setStartTime}
              placeholder="e.g. 09:15"
              keyboardType="numbers-and-punctuation"
              autoCorrect={false}
            />
            <Pressable style={[common.buttonSecondary, { paddingHorizontal: 20 }]} onPress={() => setStartTime(nowHHMM())}>
              <Text style={common.buttonSecondaryText}>Now</Text>
            </Pressable>
          </View>
          {!start.ok ? <Text style={common.error}>{start.error}</Text> : null}
        </View>
        <View>
          <Text style={common.label}>Kiln</Text>
          <TextInput style={common.input} value={kiln} onChangeText={setKiln} placeholder="Kiln" />
        </View>

        {allowCopy ? (
          <Pressable style={common.buttonSecondary} onPress={() => setPicking(true)}>
            <Text style={common.buttonSecondaryText}>Copy schedule from earlier firing</Text>
          </Pressable>
        ) : null}

        <View>
          <Text style={common.label}>Schedule name</Text>
          <TextInput style={common.input} value={name} onChangeText={setName} placeholder="e.g. Full fuse" />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['F', 'C'] as Unit[]).map((u) => (
            <Pressable
              key={u}
              style={[
                common.buttonSecondary,
                { flex: 1 },
                unit === u ? { backgroundColor: colors.accent } : null,
              ]}
              onPress={() => setUnit(u)}
              accessibilityState={{ selected: unit === u }}
            >
              <Text style={unit === u ? common.buttonText : common.buttonSecondaryText}>°{u}</Text>
            </Pressable>
          ))}
        </View>

        <SegmentEditor rows={rows} unit={unit} onChange={setRows} />

        <View>
          <Text style={common.label}>Notes</Text>
          <TextInput
            style={[common.input, { minHeight: 90, textAlignVertical: 'top' }]}
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        <Pressable style={[common.button, !canSave ? common.disabled : null]} disabled={!canSave} onPress={save}>
          <Text style={common.buttonText}>{submitLabel}</Text>
        </Pressable>
      </ScrollView>

      <FiringPicker
        visible={picking}
        title="Copy schedule from"
        firings={earlier}
        onClose={() => setPicking(false)}
        onPick={(f) => {
          let s: ReturnType<typeof copyScheduleFrom> | undefined;
          if (!attempt(() => { s = copyScheduleFrom(sql, f.id); }) || !s) return;
          setName(s.name);
          setUnit(s.unit);
          setRows(s.segments.map(formatSegment));
          setPicking(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}
