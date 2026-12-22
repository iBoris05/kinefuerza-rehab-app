package com.kinefuerza.rehab;

import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "NativeSyncBridge")
public class NativeSyncPlugin extends Plugin {
    private static final String PREFS_NAME = "kinefuerza_sync";
    private static final String KEY_EMAIL = "connected_email";
    private static final String KEY_DRIVE_URI = "drive_backup_uri";
    private String pendingBackupJson = null;

    @PluginMethod
    public void pickGoogleAccount(PluginCall call) {
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            intent = AccountManager.newChooseAccountIntent(
                    null,
                    null,
                    new String[]{"com.google"},
                    "Elige tu cuenta de Google para KineFuerza",
                    null,
                    null,
                    null
            );
        } else {
            intent = AccountManager.newChooseAccountIntent(
                    null,
                    null,
                    new String[]{"com.google"},
                    false,
                    "Elige tu cuenta de Google para KineFuerza",
                    null,
                    null,
                    null
            );
        }
        startActivityForResult(call, intent, "onAccountChosen");
    }

    @ActivityCallback
    private void onAccountChosen(PluginCall call, ActivityResult result) {
        JSObject ret = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            String email = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
            if (email != null && !email.isEmpty()) {
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_EMAIL, email).apply();
                ret.put("connected", true);
                ret.put("email", email);
                call.resolve(ret);
                return;
            }
        }
        ret.put("connected", false);
        ret.put("email", JSObject.NULL);
        ret.put("message", "No se seleccionó ninguna cuenta de Google.");
        call.resolve(ret);
    }

    @PluginMethod
    public void saveBackupToDrive(PluginCall call) {
        String json = call.getString("json", "");
        boolean forcePicker = Boolean.TRUE.equals(call.getBoolean("forcePicker", false));

        if (!forcePicker) {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String savedUriStr = prefs.getString(KEY_DRIVE_URI, null);
            if (savedUriStr != null && !savedUriStr.isEmpty()) {
                try {
                    Uri savedUri = Uri.parse(savedUriStr);
                    writeUtf8ToUri(savedUri, json);
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    ret.put("autoSaved", true);
                    ret.put("uri", savedUriStr);
                    ret.put("message", "Respaldo actualizado automáticamente en tu archivo de Google Drive.");
                    call.resolve(ret);
                    return;
                } catch (Exception ignored) {
                    // Fall through to document picker so user can re-select Drive location
                }
            }
        }

        pendingBackupJson = json;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "kinefuerza_respaldo.json");
        startActivityForResult(call, intent, "onCreateDriveDoc");
    }

    @ActivityCallback
    private void onCreateDriveDoc(PluginCall call, ActivityResult result) {
        JSObject ret = new JSObject();
        String json = pendingBackupJson != null ? pendingBackupJson : "";
        pendingBackupJson = null;

        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
            Uri uri = result.getData().getData();
            try {
                try {
                    int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
                    getContext().getContentResolver().takePersistableUriPermission(uri, flags);
                } catch (Exception ignored) {
                }
                writeUtf8ToUri(uri, json);
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_DRIVE_URI, uri.toString()).apply();

                ret.put("success", true);
                ret.put("autoSaved", false);
                ret.put("uri", uri.toString());
                ret.put("message", "Respaldo vinculado y guardado en Google Drive.");
                call.resolve(ret);
                return;
            } catch (Exception e) {
                ret.put("success", false);
                ret.put("message", "Error al escribir el respaldo en Google Drive.");
                call.resolve(ret);
                return;
            }
        }

        ret.put("success", false);
        ret.put("message", "Guardado cancelado. Tus datos siguen seguros localmente.");
        call.resolve(ret);
    }

    @PluginMethod
    public void openBackupFromDrive(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain"});
        startActivityForResult(call, intent, "onOpenDriveDoc");
    }

    @ActivityCallback
    private void onOpenDriveDoc(PluginCall call, ActivityResult result) {
        JSObject ret = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
            Uri uri = result.getData().getData();
            try {
                try {
                    int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
                    getContext().getContentResolver().takePersistableUriPermission(uri, flags);
                } catch (Exception ignored) {
                }
                String json = readUtf8FromUri(uri);
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_DRIVE_URI, uri.toString()).apply();

                ret.put("success", true);
                ret.put("json", json);
                ret.put("uri", uri.toString());
                ret.put("message", "Archivo leído correctamente desde Google Drive.");
                call.resolve(ret);
                return;
            } catch (Exception e) {
                ret.put("success", false);
                ret.put("message", "No se pudo leer el archivo seleccionado.");
                call.resolve(ret);
                return;
            }
        }
        ret.put("success", false);
        ret.put("message", "Selección cancelada.");
        call.resolve(ret);
    }

    @PluginMethod
    public void unlinkAccount(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().clear().apply();
        JSObject ret = new JSObject();
        ret.put("unlinked", true);
        call.resolve(ret);
    }

    private void writeUtf8ToUri(Uri uri, String content) throws Exception {
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new Exception("No output stream");
            out.write(content.getBytes(StandardCharsets.UTF_8));
            out.flush();
        }
    }

    private String readUtf8FromUri(Uri uri) throws Exception {
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) throw new Exception("No input stream");
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] data = new byte[4096];
            int nRead;
            while ((nRead = in.read(data, 0, data.length)) != -1) {
                buffer.write(data, 0, nRead);
            }
            return new String(buffer.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
