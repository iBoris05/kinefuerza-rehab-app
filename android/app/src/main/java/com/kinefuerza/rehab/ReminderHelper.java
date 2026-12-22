package com.kinefuerza.rehab;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.util.Calendar;

public class ReminderHelper {
    public static final String PREFS_NAME = "kinefuerza_reminders";
    public static final String CHANNEL_ID = "kinefuerza_channel";
    public static final int REQ_WORKOUT = 1001;
    public static final int REQ_POSTURE = 1002;
    public static final String EXTRA_KIND = "reminder_kind";

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Recordatorios KineFuerza",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("Avisos diarios de entrenamiento y pausas lumbares/pisada");
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    public static void showNotification(Context context, int id, String title, String body) {
        ensureChannel(context);
        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                context,
                id,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.notify(id, builder.build());
        }
    }

    public static void scheduleAllFromPrefs(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean("enabled", false);
        String workoutTime = prefs.getString("workout_time", "18:30");
        boolean postureEnabled = prefs.getBoolean("posture_enabled", false);
        String postureTime = prefs.getString("posture_time", "11:30");

        if (enabled) {
            scheduleNextWindow(context, REQ_WORKOUT, "workout", workoutTime);
        } else {
            cancelAlarm(context, REQ_WORKOUT, "workout");
        }

        if (postureEnabled) {
            scheduleNextWindow(context, REQ_POSTURE, "posture", postureTime);
        } else {
            cancelAlarm(context, REQ_POSTURE, "posture");
        }
    }

    public static void scheduleNextWindow(Context context, int reqCode, String kind, String hhmm) {
        int hour = 18;
        int minute = 30;
        try {
            String[] parts = hhmm.split(":");
            hour = Integer.parseInt(parts[0]);
            minute = Integer.parseInt(parts[1]);
        } catch (Exception ignored) {
        }

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000L) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.putExtra(EXTRA_KIND, kind);
        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager != null) {
            alarmManager.setWindow(
                    AlarmManager.RTC_WAKEUP,
                    cal.getTimeInMillis(),
                    10 * 60 * 1000L,
                    pi
            );
        }
    }

    public static void cancelAlarm(Context context, int reqCode, String kind) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.putExtra(EXTRA_KIND, kind);
        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager != null) {
            alarmManager.cancel(pi);
        }
    }
}
