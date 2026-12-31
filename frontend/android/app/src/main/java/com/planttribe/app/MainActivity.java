package com.planttribe.app;

import com.getcapacitor.BridgeActivity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.IOException;
import org.json.JSONObject;
import org.json.JSONException;

public class MainActivity extends BridgeActivity {
    private static final String ENDPOINT =
        "https://planpal-backend-latest.onrender.com/api/android/update";
    private boolean checked;
    private String pending;

    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(SessionVault.class);
        super.onCreate(state);
    }

    @Override protected void onPostResume() {
        super.onPostResume();
        if (!checked) {
            checked = true;
            new Thread(this::checkRelease, "PlantTribe-update").start();
        }
        showUpdate();
    }

    @SuppressWarnings("deprecation")
    private void checkRelease() {
        HttpURLConnection connection = null;
        try {
            int installed = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            connection = (HttpURLConnection) new URL(ENDPOINT).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(150000);
            if (connection.getResponseCode() != 200) return;
            try (var stream = connection.getInputStream()) {
                byte[] bytes = new byte[2048];
                int size = 0;
                while (size < bytes.length) {
                    int count = stream.read(bytes, size, bytes.length - size);
                    if (count < 0) break;
                    size += count;
                }
                if (size == bytes.length) return;
                JSONObject release = new JSONObject(new String(bytes, 0, size, java.nio.charset.StandardCharsets.UTF_8));
                String file = release.optString("driveFileId", "");
                if (!shouldOffer(installed, release.optInt("versionCode"), file)) return;
                runOnUiThread(() -> {
                    pending = file;
                    showUpdate();
                });
            }
        } catch (IOException | JSONException | android.content.pm.PackageManager.NameNotFoundException ignored) {
            // A failed update check should never block normal app use.
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    static boolean shouldOffer(int installed, int available, String file) {
        return available > installed && file.matches("[A-Za-z0-9_-]{10,128}");
    }

    private void showUpdate() {
        if (pending == null || isFinishing() || isDestroyed() ||
            !getLifecycle().getCurrentState().isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED)) return;
        String file = pending;
        pending = null;
        new AlertDialog.Builder(this)
            .setTitle("PlantTribe update available")
            .setMessage("Download the new APK from Google Drive, then open it and choose Update.")
            .setNegativeButton("Later", null)
            .setPositiveButton("Open Drive", (dialog, which) -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW,
                        Uri.parse("https://drive.google.com/file/d/" + file + "/view")));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(this, "Open Google Drive with a browser to update.", Toast.LENGTH_LONG).show();
                }
            }).show();
    }
}
