import { router } from 'expo-router';
import { attempt } from '../../src/ui/errors';
import { createFiring } from '../../src/data/firings';
import { useData } from '../../src/ui/DataProvider';
import { FiringForm } from '../../src/ui/FiringForm';

export default function NewFiringScreen() {
  const { sql, changed } = useData();
  return (
    <FiringForm
      allowCopy
      submitLabel="Save firing"
      onSubmit={(input, allowLeave) => {
        let id = 0;
        if (!attempt(() => { id = createFiring(sql, input); })) return;
        changed();
        allowLeave();
        router.replace(`/firing/${id}`);
      }}
    />
  );
}
