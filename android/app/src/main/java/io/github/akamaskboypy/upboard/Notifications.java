package io.github.akamaskboypy.upboard;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

final class Notifications {

    static final String CH_TIMER = "timer";
    static final String CH_ALERTS = "alerts";
    static final String CH_REMINDERS = "reminders";

    static final int ID_TIMER = 4101;
    static final int ID_ALERT = 4102;
    static final int ID_REMINDER = 4103;

    static final int ACCENT = 0xFF3B82F6;

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel timer = new NotificationChannel(CH_TIMER, "Study timer", NotificationManager.IMPORTANCE_LOW);
        timer.setDescription("Shows the running study timer");
        timer.setShowBadge(false);
        nm.createNotificationChannel(timer);

        NotificationChannel alerts = new NotificationChannel(CH_ALERTS, "Timer alerts", NotificationManager.IMPORTANCE_HIGH);
        alerts.setDescription("Rings when a Pomodoro focus or break ends");
        alerts.enableVibration(true);
        alerts.setSound(
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).build()
        );
        nm.createNotificationChannel(alerts);

        NotificationChannel reminders = new NotificationChannel(CH_REMINDERS, "Daily study reminder", NotificationManager.IMPORTANCE_DEFAULT);
        reminders.setDescription("Reminds you to study if you haven't studied yet today");
        nm.createNotificationChannel(reminders);
    }

    static PendingIntent openAppIntent(Context c, String action, int requestCode) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(action);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent timerActionIntent(Context c, String action, int requestCode) {
        Intent i = new Intent(c, TimerActionReceiver.class);
        i.setAction(action);
        return PendingIntent.getBroadcast(c, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static Notification buildTimer(Context c, TimerState s) {
        ensureChannels(c);
        long now = System.currentTimeMillis();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_TIMER)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(ACCENT)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(openAppIntent(c, MainActivity.ACTION_OPEN_TIMER, 11));

        String subtitle = s.title == null || s.title.isEmpty() ? "Study session" : s.title;

        if (s.completed) {
            b.setContentTitle(s.isBreak() ? "Break finished" : "Focus session complete ✓")
                .setContentText(s.isBreak() ? "Time to get back to studying" : subtitle + " · tap to log it")
                .setShowWhen(false)
                .setOngoing(false)
                .setAutoCancel(true);
            return b.build();
        }

        // Android 16+ Live Update: the ongoing timer is shown as a chip in the status bar, like a call.
        // The chip shows the chronometer while running and the short text while paused. Requirements:
        // ongoing, a title, standard style, not colorized, a channel above IMPORTANCE_MIN.
        b.setRequestPromotedOngoing(true);

        if (s.running) {
            b.setContentTitle(s.phaseLabel() + (s.isCountdown() ? " · time left" : ""))
                .setContentText(subtitle)
                .setShowWhen(true)
                .setUsesChronometer(true);
            if (s.isCountdown()) {
                b.setWhen(now + s.remainingMs(now));
                if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true);
            } else {
                b.setWhen(now - s.elapsedMs(now));
            }
            b.addAction(0, "Pause", timerActionIntent(c, TimerActionReceiver.ACTION_PAUSE, 21));
        } else {
            String clock = s.isCountdown() ? TimerState.formatClock(s.remainingMs(now)) + " left" : TimerState.formatClock(s.elapsedMs(now));
            b.setContentTitle(s.phaseLabel() + " · paused at " + clock).setContentText(subtitle).setShowWhen(false);
            b.setShortCriticalText("Paused");
            b.addAction(0, "Resume", timerActionIntent(c, TimerActionReceiver.ACTION_RESUME, 22));
        }
        b.addAction(0, s.isBreak() ? "End break" : "Finish & save", timerActionIntent(c, TimerActionReceiver.ACTION_FINISH, 23));
        return b.build();
    }

    static void postAlert(Context c, String title, String text) {
        ensureChannels(c);
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        Notification n = new NotificationCompat.Builder(c, CH_ALERTS)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(text)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setContentIntent(openAppIntent(c, MainActivity.ACTION_OPEN_TIMER, 12))
            .build();
        try {
            NotificationManagerCompat.from(c).notify(ID_ALERT, n);
        } catch (SecurityException ignored) {
            // Notification permission revoked
        }
    }

    static void postReminder(Context c, String title, String text) {
        ensureChannels(c);
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        Notification n = new NotificationCompat.Builder(c, CH_REMINDERS)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setAutoCancel(true)
            .setContentIntent(openAppIntent(c, MainActivity.ACTION_OPEN_TIMER, 13))
            .build();
        try {
            NotificationManagerCompat.from(c).notify(ID_REMINDER, n);
        } catch (SecurityException ignored) {
            // Notification permission revoked
        }
    }
}
