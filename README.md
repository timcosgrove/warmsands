# Warmsands

An iPhone app (Expo / React Native, TypeScript) for tracking fused-glass kiln firings: schedules, loads, pieces, and results. Data is stored locally in SQLite.

## Development

```
npm install
npm test          # data-layer tests (Jest, in Node)
npm run typecheck
npx expo start    # dev run
```

## Install on iPhone

Builds are local Xcode release builds signed with a free Apple ID. No paid developer account or EAS is needed.

### One-time setup

1. Install Xcode from the Mac App Store and open it once so it finishes installing components.
2. Point the command line tools at it: `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`
3. In Xcode, open Settings > Accounts and add your Apple ID.
4. `ios.bundleIdentifier` in `app.json` is provisionally `net.timcosgrove.warmsands`. Change it before the first install if you want a different one, and then never change it again (a different identifier is a different app with separate data).

### Install

1. Connect the iPhone to the Mac by USB and unlock it (tap Trust if asked).
2. On the iPhone, enable Developer Mode: Settings > Privacy & Security > Developer Mode, then restart when prompted. The Developer Mode toggle usually appears only after the iPhone has been connected to Xcode once (Xcode > Window > Devices and Simulators).
3. Run `npx expo run:ios --configuration Release --device` and choose your iPhone. If Xcode complains about signing, open `ios/warmsands.xcworkspace` once, pick your Apple ID team under Signing & Capabilities, then rerun the command.
4. On the iPhone, trust the developer profile: Settings > General > VPN & Device Management > your Apple ID > Trust.

The Release build runs without the Mac. All data stays on the phone.

### Every 7 days

A free Apple ID install expires after 7 days. Reconnect the iPhone and rerun the same command (`npx expo run:ios --configuration Release --device`). Your data is kept.

**Never delete the app to fix an expired install. That erases your data.**

### Backups

Use the Backup tab to export regularly and save the file to Files or iCloud Drive. Importing a file replaces all data on the phone.

**Before switching to a paid Apple account:** export, switch, then import if the data is gone (a changed team or bundle identifier installs as a new app).
