import { useCallback, useEffect, useRef } from 'react';
import { useToast } from './Toast';

/**
 * Leaving a dirty form just leaves; the edits are dropped and a brief "Edits discarded" notice
 * shows on the screen you land on. Call the returned `allowLeave()` right before navigating away
 * after a successful save to skip the notice.
 */
export function useDiscardNotice(dirty: boolean): () => void {
  const { show } = useToast();
  const dirtyRef = useRef(dirty);
  const savedRef = useRef(false);
  dirtyRef.current = dirty;
  useEffect(
    () => () => {
      if (dirtyRef.current && !savedRef.current) show('Edits discarded');
    },
    [show],
  );
  return useCallback(() => {
    savedRef.current = true;
  }, []);
}
