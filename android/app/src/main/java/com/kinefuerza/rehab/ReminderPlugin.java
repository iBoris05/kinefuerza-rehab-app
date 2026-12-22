package com.kinefuerza.rehab;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
        name = "ReminderBridge",
        permissions = {
                @Permission(
                        alias = "notifications",
                        strings = {Manifest.permission.POST_NOTIFICATIONS}
                )
        }
)
public class ReminderPlugin extends Plugin {
    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "onNotificationPermResult");
    }

    @PermissionCallback
    private void onNotificationPermResult(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleReminders(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        String workoutTime = call.getString("workoutTime", "18:30");
        String daysCsv = call.getString("daysCsv", "1,3,5,6");
        boolean postureEnabled = Boolean.TRUE.equals(call.getBoolean("postureEnabled", false));
        String postureTime = call.getString("postureTime", "11:30");

        SharedPreferences prefs = getContext().getSharedPreferences(ReminderHelper.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putBoolean("enabled", enabled)
                .putString("workout_time", workoutTime)
                .putString("days_csv", daysCsv)
                .putBoolean("posture_enabled", postureEnabled)
                .putString("posture_time", postureTime)
                .apply();

        ReminderHelper.scheduleAllFromPrefs(getContext());

        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        ret.put("message", (enabled || postureEnabled)
                ? "Recordatorios nativos programados en Android."
                : "Recordatorios desactivados.");
        call.resolve(ret);
    }

    @PluginMethod
    public void triggerTestNotification(PluginCall call) {
        String title = call.getString("title", "KineFuerza");
        String body = call.getString("body", "Recordatorio de prueba activo.");
        ReminderHelper.showNotification(getContext(), 1999, title, body);
        JSObject ret = new JSObject();
        ret.put("sent", true);
        ret.put("message", "Notificación de prueba enviada.");
        call.resolve(ret);
    }
}
