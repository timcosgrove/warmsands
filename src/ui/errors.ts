import { Alert } from 'react-native';
import { DuplicateLoadEntryError } from '../data/pieces';

/** Runs a data-layer action; on failure shows an alert and returns false. */
export function attempt(action: () => void): boolean {
  try {
    action();
    return true;
  } catch (e) {
    const message =
      e instanceof DuplicateLoadEntryError
        ? 'That piece is already in this firing'
        : e instanceof Error
          ? e.message
          : String(e);
    Alert.alert('Could not save', message);
    return false;
  }
}
