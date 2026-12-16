# MarkIt Android 1.1

## Add to the existing private repository

Copy this whole mobile-android folder beside the root website package.json. Do not put it under public, dist or src. Use the branch connected to AI Studio. This folder contains the original debug-signed APK for private testing. If your repository is public, leave private-test/MarkIt-1.1.apk out of the commit. The Android source is sufficient for editing. Review the staged files before pushing. Never commit your signing keystore.

After pushing, pull the latest commit in the existing AI Studio project and check that mobile-android/README.md is visible. Paste the contents of 01-PASTE-IN-AI-STUDIO.txt in the agent chat. The detailed implementation brief is in Google-AI-Studio-MarkIt.md. The root website is outside this folder. No deployment runs from copying this directory alone. An existing repository may have its own push-triggered workflows.

## Current build

Install private-test/MarkIt-1.1.apk on Android 8 or newer with an up-to-date Android System WebView. This is a locally debug-signed build for direct installation. Keep the signing keystore private and use the same signing key for in-place updates.

## How it connects

The APK includes the frontend from attendanceerp.zip with Android adaptations. Java loads the bundled HTML, CSS, JS and images in Android WebView at the HTTPS origin https://collagemangementlms.65912.workers.dev. REST requests to /api and the /ws WebSocket go to that live site. The web Firebase configuration comes from the supplied project. No backend is deployed by this build. Rebuild to pick up frontend changes.

## Windows build

Use JDK 21 and Node.js 24 with npm. Set ANDROID_HOME to the Android SDK containing platform android-35 and Build Tools 35.0.0. From PowerShell in this directory run ./build.ps1. The script installs the pinned frontend dependencies if needed, builds the portal, compiles Java and resources, packages the assets, aligns and signs MarkIt.apk, and verifies the signature. It uses the standard local Android debug keystore. No key is bundled.

## Startup and upgrade

Version 1.1 has Android versionCode 2. The installed version 1.0 can be upgraded with the same signer. The splash shows the original logo and a progress animation until the portal has rendered text with a visible layout. If loading fails, note the diagnostic code alongside the phone model and Android System WebView version. Retry restarts the activity. Open website launches the trusted site in a browser.

The web/android-build.mjs post-build bundles the core portal code and CSS into the entry document. It removes the startup dependency on separate ES module requests and defers optional Firebase code. Keep the script, Java files, Android resource folders and original artwork together. The CI, download widget and remote frontend update roadmap in Google-AI-Studio-MarkIt.md is a separate request for future work.

## Further testing

Test a school account, sign out and check notification delivery, then switch accounts. If permission was granted, school alerts can continue after logout until the next login. Android schedules background checks and may delay them. Use a test campus to check attendance sync, PDF export, microphone, uploads and camera options provided by the device picker. A successful signature check does not verify these workflows.


