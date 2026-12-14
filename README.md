# TSPS desktop (Electron)

A thin Windows window around the TSPS web client. All game code stays in the web client: the app
loads <https://rsps.app/play/>.

This is an unofficial project, not made or endorsed by the TSPS maintainers. Their desktop app is
[tsps-desktop-client](https://github.com/RSPSApp/tsps-desktop-client).

## Run

Needs Node.js 22.12 or newer.

```powershell
npm install
npm start
```

`npm run typecheck` checks the types only.

## Use another address

Set `TSPS_URL` to any http or https address, for example the local dev client:

```powershell
$env:TSPS_URL = "http://localhost:3000/"; npm start
```

It applies to the installed app too. The window only navigates within that address's origin.
Clear it with `Remove-Item Env:TSPS_URL`.

## Unlock the frame rate

Vsync is on by default. `--unlock-fps` turns it off:

```powershell
npx electron . --unlock-fps
```

For the installed app, add `--unlock-fps` to the shortcut's target. The client has its own FPS limit
(performance preset and GPU/HD plugin settings), so raise that as well.

## Build the installer

```powershell
npm run dist
```

This writes `release\TSPS-Setup-<version>.exe`. It is unsigned, so Windows SmartScreen will warn about
it. It installs for the current user without asking for options.

## Shortcuts

| Keys | Action |
|---|---|
| Alt+Enter | Fullscreen (F11 belongs to the game's keybinds) |
| Ctrl+R | Reload |
| Ctrl+Shift+I | DevTools, only when run from source |

Every other key goes to the game.

## Notes

- Saved data is in `%APPDATA%\tsps-electron`, including `window-state.json`. Running from source and
  the installed app share it, and only one of them can be open at a time.
- Allowed permissions, for the game's origin only: fullscreen, pointer lock, clipboard, notifications,
  microphone and persistent storage (so Chromium doesn't evict the downloaded game cache).
