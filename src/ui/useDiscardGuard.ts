import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { usePreventRemove } from 'expo-router';

/**
 * Asks "Discard changes?" when the user leaves a dirty form without saving.
 * Call the returned `allowLeave()` right before navigating away after a successful save.
 */
export function useDiscardGuard(dirty: boolean): () => void {
  const [saved, setSaved] = useState(false);
  const disablePrevention = usePreventRemove(dirty && !saved, ({ repeat }) => {
    Alert.alert('Discard changes?', 'What you typed has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => repeat() },
    ]);
  });
  return useCallback(() => {
    setSaved(true);
    disablePrevention();
  }, [disablePrevention]);
}
