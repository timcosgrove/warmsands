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
4. Create a signing certificate: in Settings > Accounts, select your Apple ID, click Manage Certificates…, then + > Apple Development. Without this the build fails with "No code signing certificates are available to use."
5. If the build later reports no team selected: open `ios/warmsands.xcworkspace` (the workspace, not the `.xcodeproj`), select the warmsands target > Signing & Capabilities, check Automatically manage signing, and set Team to your Personal Team. With the iPhone connected, Xcode also registers the phone.
6. The bundle identifier in `app.json` is `net.timcosgrove.warmsands`. Never change it: a different identifier installs as a different app with separate, empty data.

### Install

1. Connect the iPhone to the Mac by USB and unlock it (tap Trust if asked).
2. On the iPhone, enable Developer Mode: Settings > Privacy & Security > Developer Mode, then restart when prompted. The toggle usually appears only after the iPhone has been added as a device once: in Xcode, choose Product > Destination > Manage Devices..., which opens the Device Hub app, and add the iPhone there.
3. Find the iPhone's identifier: `xcrun devicectl list devices` (use the Identifier column; the name may contain a curly apostrophe that's awkward to type).
4. **The first time, run this in the Terminal app**, not in an editor or agent shell:
   `npx expo run:ios --configuration Release --device <identifier>`
   (Plain `--device` with no identifier opens a device picker, which only works in an interactive terminal.)
   When signing starts, macOS asks to let `codesign` use your key: enter your Mac password and click **Always Allow**. If this prompt can't appear, the build fails with `errSecInternalComponent`.
5. **Expect the first launch to fail** with "Unable to launch … profile has not been explicitly trusted by the user". The app is installed; iOS just won't open it yet. On the iPhone: Settings > General > VPN & Device Management > your Apple ID > Trust. Then open Warmsands from the home screen.
6. After the build, the command starts a development server and prints a QR code. The Release build doesn't need it: press Ctrl+C.

The Release build runs without the Mac. All data stays on the phone.

### Every 7 days

A free Apple ID install expires after 7 days. Reconnect the iPhone and rerun the same command (`npx expo run:ios --configuration Release --device <identifier>`). Your data is kept. After "Always Allow", the keychain prompt shouldn't return. If iOS asks you to trust the profile again, repeat step 5 of Install.

**Never delete the app to fix an expired install. That erases your data.**

### Backups

Use the Backup tab to export regularly and save the file to Files or iCloud Drive. Importing a file replaces all data on the phone.

**Before switching to a paid Apple account:** export, switch, then import if the data is gone (a changed team or bundle identifier installs as a new app).
