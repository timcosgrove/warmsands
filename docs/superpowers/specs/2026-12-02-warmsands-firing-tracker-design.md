# Warmsands v1: Firing Tracker (Design)

Date: 2026-12-02
Status: Approved 2026-12-02

## Intent

Warmsands helps a fused-glass artist keep track of their kiln work.

Each kiln firing is partly an experiment: a given set of glass, heated and
cooled on a given schedule in a given kiln, gives a particular result. Bad
results are supposed to shape how the next firing is set up. Today the artist
records none of this, so what each firing teaches is lost.

Version 1 is a **proof of concept**: an iPhone app for one person that records
firings, the pieces in each one, and how each piece turned out. It should be
quick to use in the studio, while loading or unloading the kiln.

Warmsands is also a learning exercise in starting an LLM-assisted software
project from scratch. Keeping the work small, legible and easy to change is a
goal in its own right.

## Goals

- Record each firing: date, kiln, schedule and general notes.
- Record each piece: its description and the glass it uses.
- Record each piece's trip through each firing: mold, goal for that step,
  and results.
- See any piece's full history across its firings.
- See every piece in a firing, and its results, in one place.
- Work comfortably on an iPhone in the studio.
- Never lose records: data persists on the device, and everything can be
  exported to a file.

## Non-goals (v1)

- User accounts, logins, roles or permissions. There is one user, the owner.
- Any server, sync or sharing. Data lives only on the phone.
- Web or desktop versions.
- Saved, reusable kilns, glass, molds or schedules: these are free text or
  entered per firing in v1.
- Filtering, searching or cross-cutting views, such as "all pieces that used
  this mold".
- Creating a piece before its first firing.
- Importing data from anywhere except Warmsands' own export file.
- Android. Not targeted or tested, though the chosen stack doesn't rule it out.
- App Store distribution.

## Anti-goals

- **Losing records.** For a record-keeping app this is the one unforgivable
  failure.
- **Building ahead of use.** v1 exists to be used and then adjusted. Features
  from the "future direction" list should not creep in.
- **Slow entry at the kiln.** If recording a firing is a chore, it won't get
  done.

## Constraints

- iPhone. The owner develops on a Mac.
- The owner knows TypeScript/Node well and has not used Expo or React Native.
- **The app must work in the studio with no Mac nearby.** So it runs as a
  standalone build installed on the phone, not inside Expo Go. Expo Go is
  fine for quick development iterations, but it's not how the owner uses the
  app.
- **Free Apple ID to start.** The owner builds and installs from Xcode on the
  Mac, with a release build so the app runs without the Mac. The owner accepts
  that the install expires after 7 days and has to be redone. A paid Apple
  Developer account (TestFlight) may come later. See "Protecting the data".
- Single user. Because nothing is reachable off the device, having no
  authentication is safe.

## Approaches considered

1. **Native iPhone app (Swift, SwiftUI, SwiftData).** Best native feel, and a
   Mac version would come nearly free. But the skills don't carry over to a
   future web app, agents are less reliable with SwiftData, and Xcode projects
   are harder to drive from the terminal.
2. **React Native with Expo (TypeScript, SQLite on the device). CHOSEN.**
   Fast iteration on the phone through Expo Go, the stack agents work best in,
   it matches the owner's TypeScript background, and the path to a future web
   app is short.
3. **Installable web app (data stored in the browser).** No Apple fees and
   already halfway to a web version. Rejected because iOS gives web storage
   weaker durability guarantees, which conflicts with "never lose records."

The owner chose option 2. If a fully native iPhone app is ever wanted, it
would come later, as a client of a shared API.

## Data model

Three kinds of record. Field types are conceptual; the exact storage layout is
left to the builder.

### Piece

A single artwork, across its whole life.

- **Description:** free text. What the piece is and what the artist is aiming
  for.
- **Glass used:** an ordered list of free-text entries, each typically a
  style number, production date and sheet number. All glass used across every
  stage of the piece goes here, including glass added in later firings.

### Firing

One run of the kiln.

- **Date**
- **Start time:** optional, `HH:MM` (24-hour). It records when the firing
  started and is used for nothing else. The form has a "Now" button. Added
  after v1 testing (2026-12-02); existing firings have none.
- **Kiln:** free text.
- **Schedule:**
  - **Name:** free text, such as "full fuse", "slump" or "contour fuse".
  - **Unit:** °F or °C, set once per schedule.
  - **Segments:** an ordered list of any length. Each segment has:
    - **Rate:** degrees per hour, or **AFAP** ("as fast as possible").
    - **Target:** temperature, in the schedule's unit.
    - **Hold:** hours and minutes, which can be zero.
- **Related firings:** links to other firings, which work in both directions
  (if A lists B, B shows A). No relationship type; the description says why.
  These are for links that the firing's pieces don't already imply, such as
  "this firing tests the fix for the problem in that one."
- **Notes:** free text about the run as a whole, such as "kiln ran hot".

### Load entry

One piece in one firing. This is the link between pieces and firings, which
have a many-to-many relationship: a piece goes through several firings, and a
firing holds several pieces, usually different ones each time.

- **Piece** and **firing:** the two records it links.
- **Mold:** free text, optional. It lives here because a piece's mold changes
  by step: fired flat for the fuse, then in a mold for the slump.
- **Goal for this step:** free text, such as "full fuse flat" or "contour
  fuse; add ridges".
- **Results:** free text. What happened, what went wrong, what to try next.
  Often blank when the kiln is loaded and filled in when it's unloaded.

Rules:

- A piece appears at most once in a given firing.
- Every piece starts with a load entry, because pieces are created only from
  a firing. (See "Deleting" for what happens later.)

### Worked example: soap dish

One piece, glass listed once (body glass plus the small pieces for the
ridges), and three load entries in three firings:

1. Full fuse: goal "fuse flat body", no mold.
2. Contour fuse: goal "add ridges; partial fuse to keep texture", no mold.
3. Slump: goal "shape dish", mold "soap dish mold".

Each of those firings probably held other pieces too.

## Screens and flows

### Firings list (likely the home screen)

Recent firings, newest first. Each row shows the date, schedule name, kiln and
number of pieces. There's a button to start a new firing.

### Firing page

Shows the firing's date, kiln, schedule (with its segments), notes and related
firings, then its load entries. Each load entry shows the piece description,
mold, goal and results.

**Loading the kiln:**

1. Create the firing: date (defaults to today), kiln, schedule name, unit and
   segments. The schedule can start as a **copy of an earlier firing's
   schedule**: pick a past firing, and its schedule name, unit and segments
   are copied in, ready to edit. The copy is independent, so editing it
   doesn't change the original. (Saved schedules are the eventual
   replacement, and are definitely wanted. See "Future direction".)
2. Add pieces. For each one, either:
   - **pick an existing piece**, listed most recently fired first, or
   - **create a new piece** inline (description and glass).
3. For each piece, enter the mold (optional) and the goal for this step.

**Unloading:** open the firing and enter results for each load entry. Add
notes about the run as a whole.

Everything stays editable afterward.

### Pieces list

All pieces, sorted by most recent firing, so work in progress is at the top.
Each row shows the description plus the dates of the first and most recent
firings.

### Piece page

Shows the description and glass (both editable), then the piece's load
entries in date order. Each shows its firing's date, schedule name and kiln,
plus the mold, goal and results. Tapping one opens that firing.

### Export

A single action that exports all data to a file the owner can save or share,
for example by AirDrop, email or Files. It's a backup and a future migration
path.

*Confirmed by owner:* the app shows when data was last exported,
and shows a visible reminder on the firings list when there have been changes
since then and the last export is more than 7 days old.

### Import (restore)

*Confirmed by owner:* the app can import a Warmsands export file and
replace all of its data with it, after a clear confirmation. This is what
makes export a real backup, and it's the safety net for moving from a free to
a paid Apple account (see below).

### Protecting the data

- The database lives in the app's own storage on the phone, which is included
  in normal iPhone backups (iCloud or Mac). The builder confirms that the
  SQLite file sits in a location iOS backs up, not a cache directory.
- **When the 7-day free install expires,** the app stops opening but its data
  stays on the phone. Reinstalling the same app (same bundle identifier, same
  Apple ID) from Xcode keeps the data. **Never delete the app to fix it.**
  This is documented in the project README.
- **Moving to a paid account later** changes only how the app is signed and
  installed, not its code. The bundle identifier stays the same where Apple
  allows. Because it's uncertain whether the existing data survives the
  switch, the procedure is to **export first, switch, then import if needed**.
- Schema changes include migrations that preserve existing data, and the
  migration tests run against data.

### Deleting

*Confirmed by owner:* firings, pieces and load entries can each be
deleted, after a confirmation that says what else will go.

- Deleting a firing deletes its load entries.
- Deleting a piece deletes its load entries.
- A piece left with no load entries is kept, and shown as "not fired" on the
  pieces list. So "every piece has a load entry" holds when a piece is
  created, but isn't enforced after that.
- There's no undo in v1. Export is the recovery path.

## Architecture decisions

- **One data-access layer.** All reading and writing goes through one internal
  module, never directly from screens. A future server or sync version
  replaces this layer, and the screens stay as they are.
- **Data stored on the device** in SQLite.

## Future direction (not v1; recorded so v1 doesn't block it)

- Saved kilns, glass, molds and schedules, picked from lists. Saved schedules
  are a known, high-priority want; "copy from an earlier firing" is the v1
  stand-in.
- Filtered views: by mold, by glass, by schedule type.
- A shared server API, with web or desktop clients alongside the phone app.
  This brings in real access control.
- Possibly a fully native iPhone client of that API.
- Planning pieces before their first firing.
- Leaving a form with unsaved edits discards them and shows a brief "Edits
  discarded" notice (owner's choice after testing, 2026-12-02). Possible
  follow-up: an Undo action on that notice.
- Revisit the visual design and UI. The owner dislikes the current look; no
  specifics yet.
- Estimated firing length or finish time from the schedule. Left out because
  AFAP segments and cooling depend on the kiln and the temperatures involved.
- Schedule editing: insert a segment between existing ones, and reorder
  segments. In v1, segments can only be added at the end or removed.
- Photos (confirmed as wanted, in a later iteration).

## Left to the builder

- The project's directory layout, libraries and navigation pattern within
  Expo and React Native.
- The SQLite access library and the schema (tables, keys, migrations).
- The export format. A readable format such as JSON is preferred, since it
  doubles as a migration source.
- How schedule segments are entered on a phone screen.
- Visual design, within standard iOS conventions.
- How tests are set up, though the data-access layer must have tests.
