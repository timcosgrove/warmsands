# Warmsands

Expo/React Native (TypeScript) app for tracking fused-glass kiln firings. Local SQLite via expo-sqlite.

## Commands
- `npm test` - Jest (data-layer tests run in Node via better-sqlite3)
- `npm run typecheck` - tsc --noEmit
- `npx expo start` - dev server

## Rules
- Screens never touch SQL; everything goes through `src/data/`.
- Data layer is TDD: tests use `openTestSql()` from `test/sql-node.ts`.
- Schema changes are new versioned migrations in `src/data/migrations.ts`; never edit old ones.
- Every new migration needs a test that runs it against a database containing data; table rebuilds must not cascade-delete.
- Keep the SQLite file in the default (iOS-backed-up) location, never a cache dir.
- Don't add features listed under "Future direction" in the spec.

## Docs
- Spec: docs/superpowers/specs/2026-12-02-warmsands-firing-tracker-design.md
- Plan: docs/superpowers/plans/2026-12-02-warmsands-firing-tracker.md
