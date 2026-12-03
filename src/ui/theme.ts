import { StyleSheet } from 'react-native';

export const colors = {
  bg: '#f2f2f7',
  card: '#ffffff',
  text: '#111111',
  muted: '#6b6b70',
  accent: '#c2410c',
  danger: '#d70015',
  border: '#d1d1d6',
};

export const common = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 4 },
  input: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 13, marginTop: 2 },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  buttonSecondary: {
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  buttonSecondaryText: { color: colors.accent, fontSize: 17, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  card: { backgroundColor: colors.card, borderRadius: 10, padding: 14, gap: 4 },
  heading: { fontSize: 20, fontWeight: '700', color: colors.text },
  body: { fontSize: 17, color: colors.text },
  muted: { fontSize: 15, color: colors.muted },
});
