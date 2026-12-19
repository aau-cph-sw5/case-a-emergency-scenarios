# Developing the mobile frontend with expo and android studio

The mobile app in `src/mobile/` is a native Expo (React Native) app, separate from
the browser-based web client in `src/web/`. It can be packaged as an installable
Android APK; during development, you can run it in two ways:

1. **On your own phone with Expo Go**, by scanning a QR code. This does
   **not** work on the university Wi-Fi. Instead share phone internet to the pc if testing while on the university.
2. **On a virtual phone in Android Studio.** This works on any network,
   including the university Wi-Fi.

Both need the server running. `npm run dev:web`

## Connecting the mobile app to a hosted environment

The deployed browser app, API, and Socket.IO server share one Render URL. To
run Expo against a hosted environment, set `API_URL` in the repository-root
`.env` and restart Expo:

```env
# Staging example
API_URL=https://case-a-emergency-scenarios-staging.onrender.com
```

Use the production Render URL only when building or testing the production
mobile app. This file is local configuration and must not be committed.

## Sessions

The mobile app stores a successful login token in Expo SecureStore. When the
app opens while online, it validates that token with the API before showing the
steward view. If the API cannot be reached, the token is kept so it can be
validated after reconnection; the current app does not yet show cached scenario
data in that state.

After login or a successful session restore, the app automatically connects to
Socket.IO using the session token. It disconnects when the user logs out and
reconnects with the new token after session renewal.
When network connectivity returns, the app rechecks its saved session before
reconnecting if the session could not be verified while offline.

## Before you start

1. Make sure your `.env` in the repository root contains:

   ```env
   API_URL=http://localhost:3000
   ```

## Option 1: Your phone with Expo Go (QR code)

1. Install **Expo Go** from the App Store or Google Play.
2. Start the API server in one terminal:

   ```bash
   npm run dev
   ```

3. Start Expo in a second terminal:

   ```bash
   npm run mobile
   ```

4. Scan the QR code shown in the terminal.
5. The app opens. Saving a file in `src/mobile/` updates the phone straight away.

Your phone and your PC must be on the **same network**.


## Option 2: Virtual phone in Android Studio

### 1. Install Android Studio and the SDK tools

1. Install [Android Studio](https://developer.android.com/studio).
2. In android studio open **More Actions → SDK Manager → SDK Tools**, tick
   **Android SDK Platform-Tools** and click **Apply**.
3. Tell the system where the SDK is using the commands below.

**Windows**
   ```powershell
   $sdk = "$env:LOCALAPPDATA\Android\Sdk"
   [Environment]::SetEnvironmentVariable("ANDROID_HOME", $sdk, "User")
   $path = [Environment]::GetEnvironmentVariable("Path", "User")
   [Environment]::SetEnvironmentVariable("Path", "$path;$sdk\platform-tools;$sdk\emulator", "User")
   ```
**Mac**
   ```cat >> ~/.zshrc <<'EOF'
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
   EOF
   source ~/.zshrc
   ```

### 2. Download the Samsung skin (optional)

1. Download the Galaxy A56 skin from
   [Samsung Galaxy Emulator Skins (Galaxy A)](https://developer.samsung.com/galaxy-emulator-skin/galaxy-a.html).


### 3. Create the virtual phone (1080 × 2340, 6.7")

1. Open android studio **More Actions** -> **Virtual Device Manager** -> **+ → Create Virtual Device**.
2. Click **New Hardware Profile** and fill in:
   - **Device Name:** `Samsung Galaxy A56`
   - **Screen size:** `6.7` inches
   - **Resolution:** `1080` × `2340` px
   - **skin:** `choose the Galaxy_A56 skin` just downloaded
3. Click **Finish**, select the new profile and click **Next**..

4. for the API dropdown select `API 36.0 Baklava`

### 4. Run the app on the emulator

1. Start the virtual phone from **Device Manager** and wait for the
   Android home screen.
2. Run **npm install** then start server and Expo in two terminals:

   ```bash
   npm run dev
   npm run mobile
   ```

3. Press **`a`** in the Expo terminal. The first time, Expo installs Expo Go on
   the emulator, then opens the app.

Saving a file in `src/mobile/` updates the emulator straight away.



## Testing push notifications (development build)

Push notifications **do not work in Expo Go**. Expo Go
cannot receive push notifications on Android, and the app skips push
registration when it runs in Expo Go.

### 1. Get the Firebase files

1. Download the two Firebase files from the shared OneDrive:
   - the **service account key** (used by the server to send notifications)
   - **google-services.json** (built into the app so it can receive them)
2. Save them in a folder **outside** the repository, for example `~/firebase/`.
   The service account key is a secret: never commit it.
3. Add both paths to `.env` in the repository root:

   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=/Users/you/firebase/<service-account-file>.json
   GOOGLE_SERVICES_JSON=/Users/you/firebase/google-services.json
   ```

### 2. Use a phone with Google Play

Firebase delivers notifications through Google Play services.

- **Emulator:** create the virtual phone as in Option 2, step 4, but pick a
  system image with the **Google Play** icon.


The build needs about 10–15 GB of free disk space.

### 3. Build and run the app

1. Start the API and the web app:

   ```bash
   npm run dev:web
   ```

2. In a second terminal, build and install the app:

   ```bash
   cd src/mobile
   API_URL=http://10.0.2.2:3000 npx expo run:android
   ```
10.0.2.2` is how the emulator reaches your computer. On a real phone, use
   your computer's IP address instead, for example `http://192.168.1.20:3000`.
   The first build takes several minutes. After that, code changes reload
   without a rebuild.

3. The build rewrites the `android` and `ios` scripts in `src/mobile/package.json`.
   Review the changes with `git diff -- package.json` from `src/mobile/` and undo
   only those generated edits.

### 4. Log in and test

1. Log in as a steward **after** the build is installed. The app registers for
   notifications when you log in.
2. Check that **Scenarie startet**, **Scenarie afsluttet** and
   **Stationsbeskeder** and **Global chat** are listed under Settings → Apps → (the app) →
   Notifications. Android keeps the sound a channel had when it was first
   created, so after a change to a scenario sound, uninstall the app and build
   it again.
3. Test from the control room web at `http://localhost:5173`:
   - activate or stand down a scenario for a scenario notification
   - send a message to the station the steward is checked in at for a chat
     notification
   - send a global announcement for a global-chat notification
