package com.kinefuerza.rehab;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.Calendar;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String kind = intent.getStringExtra(ReminderHelper.EXTRA_KIND);
        SharedPreferences prefs = context.getSharedPreferences(ReminderHelper.PREFS_NAME, Context.MODE_PRIVATE);

        // Convert Calendar.DAY_OF_WEEK (1=Sun..7=Sat) to JS (0=Sun..6=Sat)
        int jsDay = Calendar.getInstance().get(Calendar.DAY_OF_WEEK) - 1;

        if ("posture".equals(kind)) {
            if (prefs.getBoolean("posture_enabled", false)) {
                ReminderHelper.showNotification(
                        context,
                        ReminderHelper.REQ_POSTURE,
                        "Pausa lumbar y pisada · KineFuerza",
                        "Levántate 1 minuto, apoya el trípode del pie derecho y estira suavemente sin doblar la espalda baja."
                );
                ReminderHelper.scheduleNextWindow(
                        context,
                        ReminderHelper.REQ_POSTURE,
                        "posture",
                        prefs.getString("posture_time", "11:30")
                );
            }
            return;
        }

        if (prefs.getBoolean("enabled", false)) {
            String daysCsv = prefs.getString("days_csv", "1,3,5,6");
            boolean matchesToday = ("," + daysCsv + ",").contains("," + jsDay + ",");
            if (matchesToday) {
                ReminderHelper.showNotification(
                        context,
                        ReminderHelper.REQ_WORKOUT,
                        "Hora de tu sesión · KineFuerza",
                        "Abre tu plan de hoy, haz el check-in rápido de rodilla y lumbar y avanza con calma."
                );
            }
            ReminderHelper.scheduleNextWindow(
                    context,
                    ReminderHelper.REQ_WORKOUT,
                    "workout",
                    prefs.getString("workout_time", "18:30")
            );
        }
    }
}
