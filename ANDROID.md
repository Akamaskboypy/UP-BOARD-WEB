# Android tablet app

The Android app wraps this website with [Capacitor](https://capacitorjs.com), so both share one codebase and one Firebase database. App-only extras live in `src/native.ts` (web side) and `android/app/src/main/java/io/github/akamaskboypy/upboard/` (native side):

- **Home screen and tabs**: the app opens on a Home dashboard with three parts: Today (study time against your daily goal and the one chapter to study next, with a Start focus button), Subjects (each subject's chapters done, days to its exam and the pace needed), and This week. The board exam countdown and your streak sit beside the greeting. Home, Subjects, Timer and Progress tabs sit at the bottom in portrait and in a side rail in landscape. A small timer appears in the top bar only while a session is running. The website has the same layout.
- **Themes**: Settings → Theme has seven scenes (Winter, the default, with falling snow; Aurora; Sakura with falling petals; Starry night; Forest with fireflies; Ocean with bubbles; Ember with rising sparks) and five simple themes (Blue, Violet, Rose, Paper, Mono), each in Light, Dark and Black mode. Scenes paint a sky and scenery behind see-through cards and run edge to edge, with the snow and petals falling over the system bars. The **Moving effects** switch turns the snow and other effects off to save battery; they also stop while the app is in the background and when Android's Remove animations setting is on. The website has them too.
- **Liquid glass**: the tab bar (portrait), side rail (landscape), title, settings button, running timer and subject switcher are clear glass floating over the page, which scrolls right up to the screen edges and bends at their rims (`src/liquidGlass.ts`; browsers other than Chromium show blurred glass). Tap a tab, or slide a finger along the bar to move the droplet. Android's reduce transparency setting, where the WebView reports it, makes the glass solid.
- **Your study year**: the Progress tab shows the whole session (April to March) as twelve month calendars coloured by how much you studied each day against your daily goal, with the board exam days marked, time per month, days studied, longest streak and goal days. Tap a day to see what you studied.
- **Revision tracking**: a done chapter gets two more steps, Revised and PYQs (previous-year questions practised), as chips on its row. Each subject's header and the Home screen count all three. Finished units fold up when you open a subject.
- **Exam plan**: Home lists each subject with the days to its exam, the chapters left and the pace needed to finish them a week before the exam, leaving that week for revision. Each subject page has the same plan in its side panel, with the unfinished unit worth the most marks, and the Reset button for that subject.
- **Backup**: Settings → Backup saves your chapters and study sessions to a file (the share sheet lets you put it in Drive or Files) and restores from one. The app also keeps a copy from the start of each of the last five days. Restoring only adds back what's missing; it never removes anything.
- **Background timer**: a foreground-service notification keeps the Pomodoro or stopwatch running with the screen off or the app closed, with Pause, Resume and Finish buttons. An exact alarm rings when a Pomodoro ends.
- **Timer in the status bar**: on Android 16 and later the running timer also shows as a chip next to the clock (a Live Update, like the call chip of Google Meet), counting down a Pomodoro or up for the stopwatch, and showing "Paused" when paused. Settings → Notifications shows whether it's on and opens the Android screen to turn it on or off.
- **Timer tab**: a large ring dial with the clock, one big start/pause button, and the setup beside it in landscape or below it in portrait (Pomodoro or stopwatch, session length, subject, and a chapter list grouped by unit with done chapters ticked). Today's sessions and your daily goal sit underneath. The timer type and length lock while a session has time on it, and Reset asks before discarding that time.
- **Focus mode**: a full-screen version of the same ring that keeps the screen on and hides the system bars, with the controls beside the ring in landscape. It also works on the website.
- **Home screen widget**: shows today's study time, your streak, readiness and the live timer, and has a one-tap "Start focus" button.
- **Daily reminder**: notifies you at a set time, only if you haven't studied yet that day.
- **Sharp launch screen**: the launch logo is drawn at every screen density at the size Android shows it, so it no longer looks blurry.
- **Quick to open**: if you were signed in last time, the app opens straight onto the copy of your data saved on the tablet while Firebase checks the sign-in in the background (anything you change meanwhile is merged into your cloud copy). The launch screen goes away as soon as the app has drawn, and Firebase and the less-used screens load after that.
- **App icon**: a tick made of two page strips (cream and orange) on a navy background, used for the launcher, the launch screen and the website, with a single-colour version for themed icons on Android 13 and later.
- **Native Google sign-in**, the system share sheet for the parent link, the Back button, haptics and a tablet layout for both rotations.

App id: `io.github.akamaskboypy.upboard`.

## One-time Firebase setup (needed for Google sign-in)

1. Open the Firebase console, project `class-12th-upmsp`, then **Project settings → General → Your apps → Add app → Android**.
2. Package name: `io.github.akamaskboypy.upboard`.
3. Add the release key's **SHA-1** fingerprint (run `keytool -list -v -keystore <your .jks>` to show it).
4. Register the app. You don't need to download `google-services.json`.

Without this step the app works, but Google sign-in fails with a "not set up" message.

## Building the APK

Requirements: Node 24+ (the Capacitor CLI needs it), JDK 21 and the Android SDK (platform 37 and build-tools 37).

```bash
npm ci
npm run android:sync      # build the website and copy it into android/
npm run android:apk       # signed release APK in android/app/build/outputs/apk/release/
```

### Signing key

Android only installs an update over an existing app when both are signed with the **same key**, and Google sign-in is tied to that key's SHA-1. Keep the key safe and never commit it. Put the key outside the repo and add `android/keystore.properties`, which is gitignored:

```properties
storeFile=/absolute/path/to/upboard-release.jks
storePassword=...
keyAlias=upboard
keyPassword=...
```

In CI, set `UPBOARD_KEYSTORE_FILE`, `UPBOARD_KEYSTORE_PASSWORD`, `UPBOARD_KEY_ALIAS` and `UPBOARD_KEY_PASSWORD` instead.

Before each new release, raise `versionCode` and `versionName` in `android/app/build.gradle`.
