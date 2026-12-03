import { Pressable, Text, TextInput, View } from 'react-native';
import { colors, common } from './theme';

interface Props {
  label: string;
  values: string[];
  onChange(values: string[]): void;
  addLabel?: string;
  placeholder?: string;
}

/** Add/remove rows of free text. Callers drop blank rows on save via cleanList. */
export function StringListEditor({ label, values, onChange, addLabel = 'Add row', placeholder }: Props) {
  return (
    <View>
      <Text style={common.label}>{label}</Text>
      <View style={{ gap: 8 }}>
        {values.map((v, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              style={[common.input, { flex: 1 }]}
              value={v}
              placeholder={placeholder}
              onChangeText={(t) => onChange(values.map((x, j) => (j === i ? t : x)))}
            />
            <Pressable
              hitSlop={10}
              accessibilityLabel={`Remove ${label} row ${i + 1}`}
              onPress={() => onChange(values.filter((_, j) => j !== i))}
            >
              <Text style={{ color: colors.danger, fontSize: 15 }}>Remove</Text>
            </Pressable>
          </View>
        ))}
        <Pressable style={common.buttonSecondary} onPress={() => onChange([...values, ''])}>
          <Text style={common.buttonSecondaryText}>{addLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function cleanList(values: string[]): string[] {
  return values.map((v) => v.trim()).filter((v) => v !== '');
}
