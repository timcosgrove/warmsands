import { FlatList, Modal, Pressable, SafeAreaView, Text, View } from 'react-native';
import type { FiringSummary } from '../data/types';
import { common } from './theme';

export function describeFiring(f: FiringSummary): string {
  return [f.startTime ? `${f.date} ${f.startTime}` : f.date, f.scheduleName || 'Untitled schedule', f.kiln].filter(Boolean).join(' · ');
}

interface Props {
  visible: boolean;
  title: string;
  firings: FiringSummary[];
  onPick(f: FiringSummary): void;
  onClose(): void;
}

export function FiringPicker({ visible, title, firings, onPick, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={common.screen}>
        <View style={[common.content, { flex: 1 }]}>
          <Text style={common.heading}>{title}</Text>
          <FlatList
            data={firings}
            keyExtractor={(f) => String(f.id)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            ListEmptyComponent={<Text style={common.muted}>No firings to choose from.</Text>}
            renderItem={({ item }) => (
              <Pressable style={common.card} onPress={() => onPick(item)}>
                <Text style={common.body}>{describeFiring(item)}</Text>
              </Pressable>
            )}
          />
          <Pressable style={common.buttonSecondary} onPress={onClose}>
            <Text style={common.buttonSecondaryText}>Cancel</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
