import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { getFiring, updateFiring } from '../../../src/data/firings';
import { useData } from '../../../src/ui/DataProvider';
import { FiringForm } from '../../../src/ui/FiringForm';
import { common } from '../../../src/ui/theme';

export default function EditFiringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const firingId = Number(id);
  const { sql, changed } = useData();
  const firing = getFiring(sql, firingId);
  if (!firing) {
    return (
      <View style={[common.screen, common.content]}>
        <Text style={common.muted}>Firing not found.</Text>
      </View>
    );
  }
  return (
    <FiringForm
      initial={firing}
      submitLabel="Save changes"
      onSubmit={(input) => {
        updateFiring(sql, firingId, input);
        changed();
        router.back();
      }}
    />
  );
}
