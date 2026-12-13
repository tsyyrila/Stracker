# Stracker

A personal strength training log covering program design, workout logging, history, estimated 1RM trends, weekly
load per muscle group and a bodyweight log. It is built for a single user, runs fully offline, and needs no server
or account.

Stracker has two clients. Both use the same data model and backup format:

| Folder | Client | Stack |
|---|---|---|
| `android/` | Android app | Kotlin, Jetpack Compose, Material 3, Room, Hilt, Vico |
| `web/` | Installable offline web app (PWA) for iPhone and Android | Svelte 5, Vite, TypeScript, SQLite WASM in a Web Worker |

The web app has every feature of the Android app except the rest timer. A backup exported from one client imports
into the other.

The full specification is in [ARCHITECTURE.md](ARCHITECTURE.md). It covers the data model, rules, statistics,
backup format and screens.

## Repository layout

```
android/                Android app: Gradle project with one module (app/)
  app/schemas/          Room schemas
  tools/build.ps1       Gradle wrapper script with trimmed output
web/                    PWA
seed/library.json       Starter muscles and exercises, used by both clients
docs/mocks.html         Mock screens
ARCHITECTURE.md         Specification for both clients
.claude/plans/          Implementation plans
```

## Android app

You need Android Studio (its bundled JBR is used as the JDK) and Android SDK 37. Android Studio writes the SDK path
to `android/local.properties`.

Open `android/` in Android Studio, or run the following from `android/`:

```powershell
tools\build.ps1                               # compile check (:app:compileDebugKotlin)
tools\build.ps1 :app:assembleDebug            # build the debug APK
tools\build.ps1 :app:installDebug             # install on a phone over USB
tools\build.ps1 :app:testDebugUnitTest        # unit tests
tools\build.ps1 :app:connectedDebugAndroidTest  # DAO and migration tests, needs a device
```

The app is distributed as a debug build installed with `adb`. It signs with the auto-generated debug key, so back
up `~/.android/debug.keystore`. If the key changes, Android forces an uninstall, and the uninstall wipes the app's
data.

## Web app

Run the following from `web/`:

```powershell
npm install
npm run dev       # dev server on http://localhost:5173
npm run check     # svelte-check
npm test          # vitest
npm run build     # production build to dist/
npm run preview   # serve the build
```

The web app runs locally. Installing it on a phone and hosting it are not done yet.

## Data

- **Backup:** Settings exports and imports one JSON file (`stracker-backup-YYYY-MM-DD.json`). An import replaces
  all data.
- **CSV import:** Settings merges workout history from a CSV file with one row per set. Importing the same file
  twice adds nothing.
