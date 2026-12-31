# PlantTribe on Android

The Capacitor project bundles the Vite production build inside the APK. Its local HTTPS hostname matches the PlantTribe web origin for the backend CORS policy. Keep the site under your control. No remote server URL is required to load the bundled UI. API features require an internet connection.

## Build a test APK on Windows

Use Node 24, JDK 21, Android SDK platform 36, build tools 35.0.0 and platform tools. From the repository root in PowerShell, adjust the SDK and JDK paths if needed.

```powershell
Set-Location frontend
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
$env:VITE_API_BASE_URL = "https://planpal-backend-latest.onrender.com/api"
npm ci
npm run android:debug
```

The build script refreshes the web assets and syncs plugins before Gradle runs. Rebuild after changing the frontend. Never put backend credentials in Vite variables or Android resources.

## Install on a USB-connected test phone

Unlock the phone and authorize USB debugging for your laptop. With exactly one test device connected, run these commands from the frontend folder after a successful build.

```powershell
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
& $adb get-state
& $adb install -r android\app\build\outputs\apk\debug\app-debug.apk
& $adb shell am start -n com.planttribe.app/.MainActivity
```

Use the debug build only for testing. For distribution, sign a release APK with a private keystore stored outside Git. A release signed by a different key cannot replace the debug app in place. Back up any unsynced data before uninstalling a debug build.
