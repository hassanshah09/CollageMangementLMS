package com.markit.campus;
import android.app.*;
import android.content.*;

// Live web/asset updates load automatically inside the WebView with a single sleek
// restart banner when the app version changes. Native sideload APK download dialogs
// are intentionally removed so users are never nagged to reinstall the APK or flagged
// by Play Protect for self-install behavior.
public final class AppUpdate extends BroadcastReceiver {
    static void check(Activity a) {
        // Intentional no-op: updates are delivered silently via live web assets.
    }
    public void onReceive(Context c, Intent result) {
        // Intentional no-op.
    }
}
