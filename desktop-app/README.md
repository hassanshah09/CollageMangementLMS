# MarkIt Campus Desktop App (Windows 10/11 x64)

- **Verified Live Portal:** `https://collagemangementlms.65912.workers.dev/`
- **Package ID:** `com.markit.campus.desktop` (`MarkIt Campus`)
- **Primary Installer Artifact:** `dist/MarkIt-Setup-<version>-x64.exe`

## Quick Run & Build (Inside `desktop-app/`)
1. Install Node.js 20+
2. Install pinned dependencies:
   ```bash
   npm ci
   ```
3. Launch locally:
   ```bash
   npm start
   ```
4. Build Windows NSIS Setup & Portable `.exe`:
   ```bash
   npm run build:win
   ```

## Installer & Privacy Behavior
- Per-user NSIS assisted installer (`oneClick: false`), allowing custom install folder, Desktop/Start Menu shortcuts, clean Windows Settings uninstall, and in-place upgrades without deleting user data.
- **Close to Tray** and **Desktop Notifications** default to OFF on shared computers and can be toggled from the **MarkIt** menu or **Connection & Privacy Settings**.
