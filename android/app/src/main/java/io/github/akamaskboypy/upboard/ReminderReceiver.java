package io.github.akamaskboypy.upboard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.ZonedDateTime;

/** Daily "you haven't studied today" reminder, plus restoring alarms after a reboot or app update. */
public class ReminderReceiver extends BroadcastReceiver {

    static final String ACTION_REMIND = "io.github.akamaskboypy.upboard.REMIND";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        Context c = context.getApplicationContext();
        String action = intent.getAction();

        if (ACTION_REMIND.equals(action)) {
            SharedPreferences p = TimerState.prefs(c);
            if (p.getBoolean("r_enabled", false)) {
                String today = LocalDate.now().toString();
                String yesterday = LocalDate.now().minusDays(1).toString();
                String lastStudy = p.getString("w_last_study", "");
                TimerState timer = TimerState.load(c);
                boolean studyingNow = timer.active && timer.running;
                if (!today.equals(lastStudy) && !studyingNow) {
                    int streak = p.getInt("w_streak", 0);
                    String text = yesterday.equals(lastStudy) && streak > 0
                        ? "Keep your " + streak + "-day streak going: start a focus session now."
                        : "You haven't studied yet today. A 25-minute focus session is a great start.";
                    Notifications.postReminder(c, "Time to study 📚", text);
                }
            }
            schedule(c);
            return;
        }

        // BOOT_COMPLETED, MY_PACKAGE_REPLACED, TIME_SET, TIMEZONE_CHANGED: alarms were cleared, set them again
        schedule(c);
        TimerState s = TimerState.load(c);
        Alarms.syncTimerEnd(c, s);
        if (s.active) {
            try {
                TimerService.refresh(c);
            } catch (Exception ignored) {
                // Starting the service can be refused here; the app restores it when opened
            }
        }
        StudyWidgetProvider.updateAll(c);
    }

    /** Schedule the next reminder from the saved settings, or cancel it. */
    static void schedule(Context c) {
        SharedPreferences p = TimerState.prefs(c);
        Alarms.cancelReminder(c);
        if (!p.getBoolean("r_enabled", false)) return;
        int hour = p.getInt("r_hour", 18);
        int minute = p.getInt("r_minute", 0);
        ZonedDateTime now = ZonedDateTime.now();
        ZonedDateTime next = now.withHour(hour).withMinute(minute).withSecond(0).withNano(0);
        if (!next.isAfter(now)) next = next.plusDays(1);
        Alarms.scheduleReminder(c, next.toInstant().toEpochMilli());
    }
}
