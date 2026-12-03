import { useMemo } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { buildExport, importAll, previewImport } from '../../src/data/backup';
import { getMeta, markExported } from '../../src/data/meta';
import { useData } from '../../src/ui/DataProvider';
import { common } from '../../src/ui/theme';

function describeError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export default function BackupScreen() {
  const { sql, version, changed } = useData();
  // `version` bumps after export/import, so the date is re-read.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lastExportedAt = useMemo(() => getMeta(sql).lastExportedAt, [sql, version]);
  const lastExported = lastExportedAt ? new Date(lastExportedAt).toLocaleString() : 'Never';

  async function onExport() {
    try {
      const now = new Date();
      const data = buildExport(sql, now);
      const name = `warmsands-${now.toISOString().slice(0, 10)}.json`;
      // Temporary share copy in the cache directory; not the database.
      const file = new File(Paths.cache, name);
      file.create({ overwrite: true });
      file.write(JSON.stringify(data));
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Export Warmsands data',
      });
      // Only now does a backup exist; record it.
      markExported(sql, now);
      changed();
    } catch (e) {
      Alert.alert('Export failed', describeError(e));
    }
  }

  async function onImport() {
    let text: string;
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: '*/*', // importAll validates; a backup that lost its JSON type in transit must still be selectable
        copyToCacheDirectory: true,
      });
      if (picked.canceled) return;
      text = await new File(picked.assets[0].uri).text();
    } catch (e) {
      Alert.alert('Could not read file', describeError(e));
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      Alert.alert('Import failed', 'This file is not valid JSON. Nothing was changed.');
      return;
    }
    let preview: ReturnType<typeof previewImport>;
    try {
      preview = previewImport(parsed);
    } catch (e) {
      Alert.alert('Import failed', `${describeError(e)}\n\nNothing was changed.`);
      return;
    }
    const meta = getMeta(sql);
    const unexported =
      meta.lastChangedAt !== null && (meta.lastExportedAt === null || meta.lastChangedAt > meta.lastExportedAt);
    const { firingCount: fc, pieceCount: pc } = preview;
    const message =
      `Replace all data with the backup from ${preview.exportedAt.slice(0, 10)} ` +
      `(${fc} ${fc === 1 ? 'firing' : 'firings'}, ${pc} ${pc === 1 ? 'piece' : 'pieces'})? This can't be undone.` +
      (unexported ? "\n\nYou have changes that haven't been exported." : '');
    Alert.alert('Replace all data?', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Replace',
        style: 'destructive',
        onPress: () => {
          try {
            importAll(sql, parsed);
            changed();
            Alert.alert('Import complete', 'Your data has been replaced with the file contents.');
          } catch (e) {
            Alert.alert('Import failed', `${describeError(e)}\n\nNothing was changed.`);
          }
        },
      },
    ]);
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={common.screen} contentContainerStyle={common.content}>
      <Text style={common.heading}>Backup</Text>
      <Text style={common.muted}>
        Your data lives only on this phone. Export regularly and save the file somewhere safe, such as Files or iCloud Drive.
      </Text>
      <View style={common.card}>
        <Text style={common.label}>Last exported</Text>
        <Text style={common.body}>{lastExported}</Text>
      </View>
      <Pressable style={common.button} onPress={onExport} accessibilityRole="button">
        <Text style={common.buttonText}>Export</Text>
      </Pressable>
      <Pressable style={common.buttonSecondary} onPress={onImport} accessibilityRole="button">
        <Text style={common.buttonSecondaryText}>Import</Text>
      </Pressable>
    </ScrollView>
  );
}
