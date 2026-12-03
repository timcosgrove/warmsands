import { router } from 'expo-router';
import { createFiring } from '../../src/data/firings';
import { useData } from '../../src/ui/DataProvider';
import { FiringForm } from '../../src/ui/FiringForm';

export default function NewFiringScreen() {
  const { sql, changed } = useData();
  return (
    <FiringForm
      allowCopy
      submitLabel="Save firing"
      onSubmit={(input) => {
        const id = createFiring(sql, input);
        changed();
        router.replace(`/firing/${id}`);
      }}
    />
  );
}
