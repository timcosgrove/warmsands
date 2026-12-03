# Warmsands v1 Firing Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An iPhone app (Expo/React Native) that records kiln firings, the pieces in each, and per-piece results, stored on-device with export/import backup.

**Architecture:** All data access goes through `src/data/` — plain synchronous TypeScript functions that take a `Sql` executor interface. The app passes an expo-sqlite-backed executor; tests pass a better-sqlite3-backed one, so the whole data layer is tested in Node. Screens (expo-router) call only `src/data/` functions, never SQL.

**Tech Stack:** Expo (latest SDK from `create-expo-app`), TypeScript (strict), expo-router, expo-sqlite (sync API), expo-file-system + expo-sharing + expo-document-picker (export/import), Jest via `jest-expo` preset, better-sqlite3 (tests only).

**Spec:** `docs/superpowers/specs/2026-12-02-warmsands-firing-tracker-design.md`

## Global Constraints

- iPhone only; no Android-specific work. App must run standalone with no Mac nearby (release build installed from Xcode, free Apple ID).
- No accounts, auth, server, network calls, or sync.
- Screens never touch SQL; everything goes through `src/data/`.
- Pieces are created only from a firing (no standalone "new piece" button).
- A piece appears at most once in a given firing.
- Temperature unit (°F/°C) is set once per schedule. Rate is degrees/hour or `AFAP`. Hold is hours:minutes, may be 0.
- Related firings are bidirectional with no relationship type.
- Deleting a firing or piece deletes its load entries; a piece with no load entries is kept and shown as "not fired". No undo.
- Export reminder: shown when there are changes since the last export AND the last export (or never) is more than 7 days old.
- Import accepts only Warmsands' own export file and replaces all data after confirmation.
- The SQLite file must live in a location iOS backs up (expo-sqlite default `Documents/SQLite`), never a cache directory.
- Schema changes go through versioned migrations that preserve data.

## Review Focus

1. **A failed or malformed import must leave existing data untouched.** Import runs in one transaction and validates before writing. → Task 5 test `import of malformed file leaves data unchanged`.
2. **Copying a schedule must not alias the original.** Editing the copied segments must not change the source firing. → Task 3 test `copied schedule is independent`.
3. **Adding the same piece to a firing twice** should be refused with a clear error, not a crash or duplicate row. → Task 4 test `adding piece twice to same firing throws DuplicateLoadEntryError`.
4. **Segment input at the kiln:** blank, non-numeric, negative rate, or hold like `1:75` must be rejected with a field message, and `afap` in any case accepted. → Task 2 tests on `parseSegmentInput`.
5. **Pieces list ordering with unfired pieces:** pieces with no load entries sort after all fired pieces and show "not fired" rather than a blank or `Invalid Date`. → Task 4 test `listPieces puts unfired pieces last`.

---

## Prerequisites (owner, one-time)

The Mac currently has only Command Line Tools — no Xcode. Tasks 1–5 need only Node. Before Task 6's simulator check and Task 8's on-device build:

- Install Xcode from the Mac App Store, open it once to accept the license and install the iOS platform.
- `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`
- Xcode → Settings → Accounts → add your Apple ID (creates the free "Personal Team").

## File Structure

```
app/                         expo-router screens
  _layout.tsx                root: DataProvider + tab navigator
  (tabs)/_layout.tsx         tabs: Firings, Pieces, Backup
  (tabs)/index.tsx           firings list (+ export reminder banner)
  (tabs)/pieces.tsx          pieces list
  (tabs)/backup.tsx          export / import / last exported
  firing/new.tsx             create firing (incl. copy schedule)
  firing/[id]/index.tsx      firing page
  firing/[id]/edit.tsx       edit firing
  firing/[id]/add-piece.tsx  pick existing or create new piece
  load-entry/[id].tsx        edit mold / goal / results
  piece/[id].tsx             piece page (history, edit desc/glass)
src/data/
  sql.ts                     Sql interface
  sql-expo.ts                expo-sqlite adapter
  migrations.ts              versioned schema + migrate()
  types.ts                   domain types
  schedule.ts                segment parsing/formatting (pure)
  firings.ts                 firing CRUD, related links, copy schedule
  pieces.ts                  pieces + load entries
  backup.ts                  export/import + reminder logic
  meta.ts                    last_changed / last_exported
src/ui/
  DataProvider.tsx           opens DB, runs migrate, provides Sql + refresh tick
  SegmentEditor.tsx          editable segment list
  StringListEditor.tsx       glass list editor
test/
  sql-node.ts                better-sqlite3 adapter for tests
  *.test.ts                  one per src/data module
README.md                    run, build-to-phone, 7-day reinstall, never delete app
CLAUDE.md                    short agent instructions + links to spec/plan
```

---

### Task 1: Project scaffold, Sql interface, migrations

**Files:**
- Create: project via `npx create-expo-app@latest . --template blank-typescript` (repo root; keep `docs/`)
- Create: `src/data/sql.ts`, `src/data/migrations.ts`, `test/sql-node.ts`, `test/migrations.test.ts`, `README.md`, `CLAUDE.md`
- Modify: `package.json` (scripts `test`, `typecheck`; jest preset `jest-expo`), `tsconfig.json` (`"strict": true`)

**Interfaces:**
- Produces:
  ```ts
  // src/data/sql.ts
  export type SqlValue = string | number | null;
  export interface Sql {
    run(sql: string, params?: SqlValue[]): { changes: number; lastInsertRowId: number };
    all<T>(sql: string, params?: SqlValue[]): T[];
    get<T>(sql: string, params?: SqlValue[]): T | undefined;
    exec(sql: string): void;                 // multi-statement, no params
    transaction<T>(fn: () => T): T;          // rollback on throw
  }
  // src/data/migrations.ts
  export const SCHEMA_VERSION: number;       // 1
  export function migrate(sql: Sql): void;   // idempotent; uses PRAGMA user_version
  // test/sql-node.ts
  export function openTestSql(): Sql;        // fresh in-memory better-sqlite3, foreign_keys ON
  ```

Schema v1 (all ids `INTEGER PRIMARY KEY`, dates ISO `YYYY-MM-DD` text, timestamps ISO text):
- `firing(id, date NOT NULL, kiln TEXT NOT NULL DEFAULT '', schedule_name TEXT NOT NULL DEFAULT '', schedule_unit TEXT NOT NULL CHECK (schedule_unit IN ('F','C')), segments_json TEXT NOT NULL DEFAULT '[]', notes TEXT NOT NULL DEFAULT '', created_at, updated_at)`
- `piece(id, description TEXT NOT NULL DEFAULT '', glass_json TEXT NOT NULL DEFAULT '[]', created_at, updated_at)`
- `load_entry(id, piece_id REFERENCES piece ON DELETE CASCADE, firing_id REFERENCES firing ON DELETE CASCADE, mold TEXT NOT NULL DEFAULT '', goal TEXT NOT NULL DEFAULT '', results TEXT NOT NULL DEFAULT '', UNIQUE(piece_id, firing_id))`
- `firing_link(a_id, b_id, both REFERENCES firing ON DELETE CASCADE, CHECK (a_id < b_id), PRIMARY KEY(a_id, b_id))`
- `meta(key TEXT PRIMARY KEY, value TEXT)`

- [ ] **Step 1:** Scaffold the app, `npm i -D better-sqlite3 @types/better-sqlite3 jest-expo jest @types/jest`, `npx expo install expo-sqlite expo-router`. Confirm `npm run typecheck` passes on the template.
- [ ] **Step 2: Write failing tests** in `test/migrations.test.ts`:
  - `migrate creates all tables` — after `migrate`, `sqlite_master` names include `firing, piece, load_entry, firing_link, meta`; `PRAGMA user_version` = `SCHEMA_VERSION`.
  - `migrate is idempotent` — calling twice throws nothing, version unchanged.
  - `duplicate load entry rejected by schema` — inserting the same `(piece_id, firing_id)` twice throws.
  - `firing_link requires a_id < b_id` — insert `(2,1)` throws.
- [ ] **Step 3:** Run `npm test -- migrations` → FAIL (module not found).
- [ ] **Step 4:** Implement `sql.ts`, `test/sql-node.ts`, `migrations.ts` (ordered array of migration functions; apply those above `user_version` inside a transaction; set `PRAGMA foreign_keys = ON` in adapters).
- [ ] **Step 5:** Run `npm test -- migrations` → PASS; `npm run typecheck` → clean.
- [ ] **Step 6:** Write `README.md` (what it is; `npm test`; dev run; placeholder "Install on iPhone" section filled in Task 7) and `CLAUDE.md` (≤20 lines: commands, "screens never touch SQL", "data layer is TDD with `openTestSql`", "don't add features listed under Future direction", links to spec and this plan).
- [ ] **Step 7: Commit** — `git add -A && git commit -m "chore: scaffold Expo app with SQLite schema and migrations"`

### Task 2: Domain types and schedule segment parsing

**Files:**
- Create: `src/data/types.ts`, `src/data/schedule.ts`, `test/schedule.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export type Unit = 'F' | 'C';
  export type Rate = number | 'AFAP';
  export interface Segment { rate: Rate; target: number; holdMinutes: number }
  export interface Schedule { name: string; unit: Unit; segments: Segment[] }
  export interface Firing { id: number; date: string; kiln: string; schedule: Schedule; notes: string }
  export interface FiringSummary { id: number; date: string; kiln: string; scheduleName: string; pieceCount: number }
  export interface Piece { id: number; description: string; glass: string[] }
  export interface PieceSummary { id: number; description: string; firstFiringDate: string | null; lastFiringDate: string | null }
  export interface LoadEntry { id: number; pieceId: number; firingId: number; mold: string; goal: string; results: string }
  export interface FiringLoadEntry extends LoadEntry { pieceDescription: string }
  export interface PieceHistoryEntry extends LoadEntry { firingDate: string; scheduleName: string; kiln: string }
  // schedule.ts
  export interface SegmentInput { rate: string; target: string; hold: string } // raw text fields
  export type ParseResult = { ok: true; segment: Segment } | { ok: false; errors: Partial<Record<keyof SegmentInput, string>> };
  export function parseSegmentInput(input: SegmentInput): ParseResult;
  export function formatSegment(s: Segment): SegmentInput;   // inverse, for editing
  export function formatHold(minutes: number): string;       // 90 -> "1:30", 0 -> "0:00"
  ```

- [ ] **Step 1: Write failing tests** in `test/schedule.test.ts`:
  - `parses numeric rate, target, hold` — `{rate:'300',target:'1225',hold:'0:30'}` → `{rate:300,target:1225,holdMinutes:30}`.
  - `accepts AFAP case-insensitively` — `'afap'`, `' AFAP '` → `rate:'AFAP'`.
  - `hold accepts bare minutes and h:mm` — `'10'` → 10, `'1:05'` → 65, `''` → 0.
  - `rejects bad input with per-field errors` — rate `''`, `'abc'`, `'-5'`, `'0'` → `errors.rate` defined; target `''`/`'x'` → `errors.target`; hold `'1:75'`, `'-1'`, `'a'` → `errors.hold`.
  - `formatSegment round-trips` — `parseSegmentInput(formatSegment(s))` equals `s` for AFAP and numeric cases.
  - `formatHold` — 0→`"0:00"`, 90→`"1:30"`, 605→`"10:05"`.
- [ ] **Step 2:** `npm test -- schedule` → FAIL.
- [ ] **Step 3:** Implement `types.ts` and `schedule.ts`. Target may be any finite number (0 allowed, decimals allowed); rate must be finite > 0 or AFAP; hold minutes integer 0–59 in `h:mm`.
- [ ] **Step 4:** `npm test -- schedule` → PASS.
- [ ] **Step 5: Commit** — `feat: schedule segment types and parsing`

### Task 3: Firings repository

**Files:**
- Create: `src/data/meta.ts`, `src/data/firings.ts`, `test/firings.test.ts`

**Interfaces:**
- Consumes: `Sql`, `migrate`, `openTestSql`, types from Task 2.
- Produces:
  ```ts
  // meta.ts
  export function markChanged(sql: Sql, now?: Date): void;     // sets meta.last_changed_at
  export function getMeta(sql: Sql): { lastChangedAt: string | null; lastExportedAt: string | null };
  export function markExported(sql: Sql, now?: Date): void;
  // firings.ts
  export interface FiringInput { date: string; kiln: string; schedule: Schedule; notes: string }
  export function createFiring(sql: Sql, input: FiringInput): number;
  export function updateFiring(sql: Sql, id: number, input: FiringInput): void;
  export function getFiring(sql: Sql, id: number): Firing | undefined;
  export function listFirings(sql: Sql): FiringSummary[];           // date desc, then id desc
  export function deleteFiring(sql: Sql, id: number): void;
  export function copyScheduleFrom(sql: Sql, firingId: number): Schedule; // deep copy
  export function linkFirings(sql: Sql, a: number, b: number): void;     // normalizes order; no-op if exists; throws if a===b
  export function unlinkFirings(sql: Sql, a: number, b: number): void;
  export function listRelatedFirings(sql: Sql, id: number): FiringSummary[];
  ```
  Every mutating function in `src/data/` calls `markChanged` inside its transaction.

- [ ] **Step 1: Write failing tests** (`beforeEach`: `sql = openTestSql(); migrate(sql)`):
  - `create and get round-trips schedule segments in order` — 3 segments incl. AFAP and holdMinutes 0.
  - `listFirings newest first with piece count` — two firings, dates `2026-11-01`, `2026-11-20`; second first; pieceCount 0 (insert one load_entry row directly to assert 1).
  - `updateFiring replaces fields`.
  - `copied schedule is independent` — mutate returned `segments[0].target`; `getFiring(src).schedule` unchanged; create a new firing from the copy, update it, source still unchanged.
  - `links are bidirectional` — `linkFirings(b,a)`; `listRelatedFirings(a)` contains b and vice versa; linking twice → one row; `linkFirings(a,a)` throws.
  - `deleteFiring removes its load entries and links` — counts go to 0.
  - `mutations set last_changed_at` — `getMeta().lastChangedAt` non-null after `createFiring`.
- [ ] **Step 2:** `npm test -- firings` → FAIL.
- [ ] **Step 3:** Implement `meta.ts` and `firings.ts`. Segments stored as JSON in `segments_json`.
- [ ] **Step 4:** `npm test -- firings` → PASS.
- [ ] **Step 5: Commit** — `feat: firings repository with schedule copy and related links`

### Task 4: Pieces and load entries repository

**Files:**
- Create: `src/data/pieces.ts`, `test/pieces.test.ts`

**Interfaces:**
- Consumes: Task 3 (`createFiring`, `markChanged`), types.
- Produces:
  ```ts
  export class DuplicateLoadEntryError extends Error {}
  export interface PieceInput { description: string; glass: string[] }
  export interface LoadEntryInput { mold: string; goal: string; results: string }
  export function createPieceInFiring(sql: Sql, firingId: number, piece: PieceInput, entry: LoadEntryInput): { pieceId: number; loadEntryId: number };
  export function addPieceToFiring(sql: Sql, firingId: number, pieceId: number, entry: LoadEntryInput): number; // throws DuplicateLoadEntryError
  export function updatePiece(sql: Sql, id: number, input: PieceInput): void;
  export function getPiece(sql: Sql, id: number): Piece | undefined;
  export function listPieces(sql: Sql): PieceSummary[];        // lastFiringDate desc, unfired last, then id desc
  export function listPiecesForPicker(sql: Sql, excludeFiringId: number): PieceSummary[]; // same order, excludes pieces already in that firing
  export function getPieceHistory(sql: Sql, pieceId: number): PieceHistoryEntry[]; // firing date asc
  export function listLoadEntriesForFiring(sql: Sql, firingId: number): FiringLoadEntry[]; // id asc
  export function getLoadEntry(sql: Sql, id: number): LoadEntry | undefined;
  export function updateLoadEntry(sql: Sql, id: number, input: LoadEntryInput): void;
  export function removeLoadEntry(sql: Sql, id: number): void;  // piece is kept
  export function deletePiece(sql: Sql, id: number): void;      // cascades load entries
  ```

- [ ] **Step 1: Write failing tests:**
  - `createPieceInFiring creates piece and entry atomically` — glass list order preserved.
  - `adding piece twice to same firing throws DuplicateLoadEntryError` — and only one row exists.
  - `soap dish history` — one piece through three firings (`2026-10-01` full fuse/no mold, `2026-10-03` contour fuse, `2026-10-06` slump/mold "soap dish mold"), inserted out of date order; `getPieceHistory` returns them ascending with schedule names and molds.
  - `listPieces first/last dates and ordering` — piece A last fired 2026-11-10, piece B 2026-11-20 → B, A; first/last dates correct.
  - `listPieces puts unfired pieces last` — after `removeLoadEntry` on a piece's only entry, it appears last with both dates `null` and still exists via `getPiece`.
  - `listPiecesForPicker excludes pieces already in the firing`.
  - `deletePiece removes its load entries`; firing remains.
  - `results can be blank then filled` — create with `results:''`, `updateLoadEntry` sets text.
- [ ] **Step 2:** `npm test -- pieces` → FAIL.
- [ ] **Step 3:** Implement `pieces.ts`; map SQLite UNIQUE violation on `load_entry` to `DuplicateLoadEntryError`.
- [ ] **Step 4:** `npm test -- pieces` → PASS.
- [ ] **Step 5: Commit** — `feat: pieces and load entries repository`

### Task 5: Export, import, reminder

**Files:**
- Create: `src/data/backup.ts`, `test/backup.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  ```ts
  export interface ExportFile {
    format: 'warmsands-export';
    version: 1;                       // export format version, independent of SCHEMA_VERSION
    exportedAt: string;               // ISO
    firings: Array<Firing & { relatedIds: number[] }>;
    pieces: Piece[];
    loadEntries: LoadEntry[];
  }
  export class InvalidExportError extends Error {}
  export function exportAll(sql: Sql, now?: Date): ExportFile;   // also calls markExported
  export function importAll(sql: Sql, data: unknown): void;      // validate, then replace everything in one transaction; preserves ids
  export function shouldRemindExport(meta: { lastChangedAt: string | null; lastExportedAt: string | null }, now: Date): boolean;
  ```

- [ ] **Step 1: Write failing tests:**
  - `export then import into fresh db reproduces data` — build the soap dish fixture plus a link; `importAll(fresh, JSON.parse(JSON.stringify(exportAll(src))))`; `listFirings`, `listPieces`, `getPieceHistory`, `listRelatedFirings` equal on both.
  - `import replaces existing data` — target db with unrelated records ends with only imported ones.
  - `import of malformed file leaves data unchanged` — for `null`, `{format:'other'}`, `{format:'warmsands-export',version:99}`, and a valid file whose loadEntry references a missing piece: throws `InvalidExportError`; target `listFirings`/`listPieces` unchanged.
  - `exportAll sets lastExportedAt`.
  - `shouldRemindExport` — no changes ever → false; changed, never exported → true; changed after export, export 8 days ago → true; export 6 days ago → false; export 8 days ago but no change since → false.
- [ ] **Step 2:** `npm test -- backup` → FAIL.
- [ ] **Step 3:** Implement. Validate structure and referential integrity before any write; then delete all rows and insert with original ids inside `sql.transaction`. Import counts as a change (`markChanged`) but sets `lastExportedAt` to the file's `exportedAt`.
- [ ] **Step 4:** `npm test` (whole suite) → PASS.
- [ ] **Step 5: Commit** — `feat: export/import backup and export reminder`

### Task 6: App shell, DB provider, firings screens

**Files:**
- Create: `src/data/sql-expo.ts`, `src/ui/DataProvider.tsx`, `src/ui/SegmentEditor.tsx`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/firing/new.tsx`, `app/firing/[id]/index.tsx`, `app/firing/[id]/edit.tsx`
- Delete: template `App.tsx` / `index.ts` per expo-router setup docs; set `"main": "expo-router/entry"`.

**Interfaces:**
- Consumes: all of `src/data/`.
- Produces:
  ```ts
  // sql-expo.ts
  export function openExpoSql(name?: string): Sql;   // default 'warmsands.db', default directory (Documents/SQLite)
  // DataProvider.tsx
  export function DataProvider(props: { children: React.ReactNode }): JSX.Element; // opens, migrates once
  export function useData(): { sql: Sql; version: number; changed(): void };      // bump version after mutations to re-query
  ```

Screens:
- **Firings list** (home tab): rows "date · schedule name · kiln · N pieces"; "New firing" button; export reminder banner linking to Backup tab when `shouldRemindExport(getMeta(sql), new Date())`.
- **New / edit firing:** date (default today, ISO), kiln, schedule name, unit toggle F/C, `SegmentEditor` (add/remove/reorder-by-delete rows of rate/target/hold text fields using `parseSegmentInput`, inline errors, save disabled while any row invalid), notes. On new: "Copy schedule from earlier firing" opens a list of firings → fills name/unit/segments via `copyScheduleFrom`.
- **Firing page:** header fields, segments shown as `rate°/hr → target° hold h:mm` (AFAP shown as `AFAP`), notes, related firings (add via picker / remove), load entries list (piece description, mold, goal, results or "no results yet"), each tappable to `load-entry/[id]` (Task 7), "Add piece" button (Task 7), Edit, Delete (Alert confirm naming the number of load entries removed).

- [ ] **Step 1:** expo-sqlite doesn't run under Node, so pin the adapter contract instead: add `test/sql-contract.ts` exporting `runSqlContract(open: () => Sql)` (run/get/all, `transaction` rolls back on throw) and call it from `test/sql-node.test.ts`. `sql-expo.ts` satisfies the same `Sql` interface, enforced by typecheck.
- [ ] **Step 2:** `npm test` → PASS; implement `sql-expo.ts` with `openDatabaseSync`, `runSync`, `getAllSync`, `getFirstSync`, `execSync`, `withTransactionSync`.
- [ ] **Step 3:** Implement provider, tabs, and the firing screens above.
- [ ] **Step 4:** `npm run typecheck` → clean. `npx expo start`, open in iOS Simulator (needs Xcode) or Expo Go: create a firing with 3 segments incl. AFAP, copy its schedule into a second firing and edit it, confirm the first is unchanged, link the two, delete one.
- [ ] **Step 5: Commit** — `feat: app shell and firing screens`

### Task 7: Add-piece flow, load entry, pieces screens

**Files:**
- Create: `src/ui/StringListEditor.tsx`, `app/firing/[id]/add-piece.tsx`, `app/load-entry/[id].tsx`, `app/(tabs)/pieces.tsx`, `app/piece/[id].tsx`

Screens:
- **Add piece** (from firing page): segmented control "Existing / New". Existing → `listPiecesForPicker(firingId)` list. New → description + `StringListEditor` for glass. Both then show mold + goal fields; save calls `addPieceToFiring` or `createPieceInFiring`. Show `DuplicateLoadEntryError` as an alert (shouldn't occur via picker, but guard).
- **Load entry:** edit mold, goal, results (multiline); "Remove from firing" (confirm; piece is kept).
- **Pieces list** (tab): description, "first – last" dates or "not fired"; tap → piece page. No create button.
- **Piece page:** editable description and glass; history from `getPieceHistory` (date, schedule name, kiln, mold, goal, results), tap → firing page; Delete (confirm naming number of firings it will be removed from).

- [ ] **Step 1:** Implement screens.
- [ ] **Step 2:** `npm run typecheck` and `npm test` → clean/PASS.
- [ ] **Step 3:** Manual run: enter the soap dish across three firings, each with one other piece; check piece page history order, pieces list order, firing page shows both pieces; remove one of the other pieces from its only firing and confirm it shows "not fired" on the pieces list.
- [ ] **Step 4: Commit** — `feat: add-piece flow, load entries, pieces screens`

### Task 8: Backup screen and install on iPhone

**Files:**
- Create: `app/(tabs)/backup.tsx`
- Modify: `README.md`, `app.json` (`ios.bundleIdentifier`, e.g. `net.<owner>.warmsands` — owner picks; must not change later)

Backup tab:
- "Last exported: <date>" or "Never".
- **Export:** `exportAll` → write `warmsands-YYYY-MM-DD.json` to `FileSystem.cacheDirectory` (the export copy, not the DB) → `Sharing.shareAsync`.
- **Import:** `DocumentPicker.getDocumentAsync({ type: 'application/json' })` → read → `JSON.parse` → Alert "Replace all data with this file?" → `importAll`; on `InvalidExportError` or parse failure show the message and change nothing.

- [ ] **Step 1:** `npx expo install expo-file-system expo-sharing expo-document-picker`; implement the screen.
- [ ] **Step 2:** `npm run typecheck`, `npm test` → clean/PASS.
- [ ] **Step 3:** Owner completes Prerequisites, sets `bundleIdentifier`, connects iPhone by USB, enables Developer Mode on the phone, then `npx expo run:ios --configuration Release --device`. Trust the developer profile on the phone (Settings → General → VPN & Device Management).
- [ ] **Step 4:** On-device check with the Mac disconnected/off network: app opens; create a firing; export to Files; delete that firing; import the file; firing is back.
- [ ] **Step 5:** Fill README "Install on iPhone": the Step 3 command; "the install expires after 7 days — reconnect and rerun the same command; your data is kept"; **"never delete the app to fix an expired install — that erases your data"**; "before switching to a paid Apple account: export, switch, import if needed".
- [ ] **Step 6: Commit** — `feat: backup screen; document on-device install`
