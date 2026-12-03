import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { parseSegmentInput, type SegmentInput } from '../data/schedule';
import { colors, common } from './theme';

export function isSegmentRowValid(row: SegmentInput): boolean {
  return parseSegmentInput(row).ok;
}

interface Props {
  rows: SegmentInput[];
  unit: 'F' | 'C';
  onChange(rows: SegmentInput[]): void;
}

export function SegmentEditor({ rows, unit, onChange }: Props) {
  const setField = (i: number, field: keyof SegmentInput, value: string) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, [field]: value } : r)));

  return (
    <View style={styles.wrap}>
      {rows.map((row, i) => {
        const parsed = parseSegmentInput(row);
        // Show errors only once a row has some input, so a fresh blank row isn't red.
        const touched = row.rate !== '' || row.target !== '' || row.hold !== '';
        const errors = !parsed.ok && touched ? parsed.errors : {};
        return (
          <View key={i} style={common.card}>
            <View style={styles.header}>
              <Text style={common.muted}>Segment {i + 1}</Text>
              <Pressable
                onPress={() => onChange(rows.filter((_, j) => j !== i))}
                accessibilityLabel={`Remove segment ${i + 1}`}
                hitSlop={10}
              >
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
            <View style={styles.fields}>
              <View style={styles.field}>
                <TextInput
                  style={[common.input, errors.rate ? common.inputError : null]}
                  value={row.rate}
                  onChangeText={(v) => setField(i, 'rate', v)}
                  placeholder={`${unit}°/hr or AFAP`}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  accessibilityLabel={`Segment ${i + 1} rate`}
                />
                {errors.rate ? <Text style={common.error}>{errors.rate}</Text> : null}
              </View>
              <View style={styles.field}>
                <TextInput
                  style={[common.input, errors.target ? common.inputError : null]}
                  value={row.target}
                  onChangeText={(v) => setField(i, 'target', v)}
                  placeholder={`Target °${unit}`}
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel={`Segment ${i + 1} target`}
                />
                {errors.target ? <Text style={common.error}>{errors.target}</Text> : null}
              </View>
              <View style={styles.field}>
                <TextInput
                  style={[common.input, errors.hold ? common.inputError : null]}
                  value={row.hold}
                  onChangeText={(v) => setField(i, 'hold', v)}
                  placeholder="h:mm or minutes"
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel={`Segment ${i + 1} hold, h:mm or minutes`}
                />
                {errors.hold ? <Text style={common.error}>{errors.hold}</Text> : null}
              </View>
            </View>
          </View>
        );
      })}
      <Pressable
        style={common.buttonSecondary}
        onPress={() => onChange([...rows, { rate: '', target: '', hold: '' }])}
      >
        <Text style={common.buttonSecondaryText}>Add segment</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  remove: { color: colors.danger, fontSize: 15 },
  fields: { gap: 8 },
  field: {},
});
