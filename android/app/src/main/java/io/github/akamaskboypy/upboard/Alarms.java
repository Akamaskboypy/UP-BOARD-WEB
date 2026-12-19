package io.github.akamaskboypy.upboard;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

final class Alarms {

    private static PendingIntent timerEndIntent(Context c) {
        Intent i = new Intent(c, TimerActionReceiver.class).setAction(TimerActionReceiver.ACTION_TIMER_END);
        return PendingIntent.getBroadcast(c, 31, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent reminderIntent(Context c) {
        Intent i = new Intent(c, ReminderReceiver.class).setAction(ReminderReceiver.ACTION_REMIND);
        return PendingIntent.getBroadcast(c, 32, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void setExact(Context c, long atMs, PendingIntent pi) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        boolean exactAllowed = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (exactAllowed) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
        }
    }

    /** Schedule (or cancel) the "Pomodoro finished" alarm to match the timer state. */
    static void syncTimerEnd(Context c, TimerState s) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = timerEndIntent(c);
        if (am != null) am.cancel(pi);
        if (s.active && s.running && !s.completed && s.isCountdown()) {
            long now = System.currentTimeMillis();
            setExact(c, now + s.remainingMs(now), pi);
        }
    }

    static void retryTimerEnd(Context c, long atMs) {
        setExact(c, atMs, timerEndIntent(c));
    }

    static void scheduleReminder(Context c, long atMs) {
        setExact(c, atMs, reminderIntent(c));
    }

    static void cancelReminder(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(reminderIntent(c));
    }
}
