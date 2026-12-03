import { Text, View } from 'react-native';
import { common } from '../../src/ui/theme';

export default function BackupScreen() {
  return (
    <View style={[common.screen, common.content]}>
      <Text style={common.heading}>Backup</Text>
    </View>
  );
}
