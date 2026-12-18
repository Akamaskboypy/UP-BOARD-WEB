package io.github.akamaskboypy.upboard;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;

/** Home screen widget: today's study time, streak, overall readiness and the live timer. */
public class StudyWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, StudyWidgetProvider.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = build(c);
        for (int id : ids) m.updateAppWidget(id, v);
    }

    static String formatMinutes(int minutes) {
        if (minutes < 60) return minutes + "m";
        return (minutes / 60) + "h " + (minutes % 60) + "m";
    }

    static RemoteViews build(Context c) {
        SharedPreferences p = TimerState.prefs(c);
        String today = LocalDate.now().toString();
        String yesterday = LocalDate.now().minusDays(1).toString();
        String lastStudy = p.getString("w_last_study", "");

        int todayMin = today.equals(p.getString("w_date", "")) ? p.getInt("w_today_min", 0) : 0;
        int streak = (today.equals(lastStudy) || yesterday.equals(lastStudy)) ? p.getInt("w_streak", 0) : 0;
        int ready = p.getInt("w_ready_pct", 0);
        int done = p.getInt("w_done", 0);
        int total = p.getInt("w_total", 0);
        boolean hasData = p.contains("w_total");

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_study);
        v.setTextViewText(R.id.w_today, formatMinutes(todayMin));
        v.setTextViewText(R.id.w_streak, streak + (streak == 1 ? " day" : " days"));
        v.setTextViewText(R.id.w_ready, ready + "%");
        v.setTextViewText(R.id.w_chapters, hasData ? done + " / " + total + " chapters done" : "Open the app to sync your progress");
        v.setProgressBar(R.id.w_progress, 100, Math.max(0, Math.min(100, ready)), false);

        TimerState s = TimerState.load(c);
        long now = System.currentTimeMillis();
        if (s.active && !s.completed) {
            v.setViewVisibility(R.id.w_timer_row, View.VISIBLE);
            v.setTextViewText(R.id.w_timer_label, s.phaseLabel() + (s.running ? "" : " · paused") + (s.title == null || s.title.isEmpty() ? "" : " · " + s.title));
            long base;
            if (s.isCountdown()) base = SystemClock.elapsedRealtime() + s.remainingMs(now);
            else base = SystemClock.elapsedRealtime() - s.elapsedMs(now);
            v.setChronometer(R.id.w_timer_clock, base, null, s.running);
            if (Build.VERSION.SDK_INT >= 24) v.setChronometerCountDown(R.id.w_timer_clock, s.isCountdown());
            v.setTextViewText(R.id.w_button, "Open timer");
            v.setOnClickPendingIntent(R.id.w_button, Notifications.openAppIntent(c, MainActivity.ACTION_OPEN_TIMER, 41));
        } else {
            v.setViewVisibility(R.id.w_timer_row, View.GONE);
            v.setTextViewText(R.id.w_button, "▶  Start focus");
            v.setOnClickPendingIntent(R.id.w_button, Notifications.openAppIntent(c, MainActivity.ACTION_START_FOCUS, 42));
        }
        v.setOnClickPendingIntent(R.id.w_root, Notifications.openAppIntent(c, MainActivity.ACTION_OPEN_APP, 43));
        return v;
    }
}
