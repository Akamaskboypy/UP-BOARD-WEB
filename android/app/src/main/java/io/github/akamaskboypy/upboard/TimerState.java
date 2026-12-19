package io.github.akamaskboypy.upboard;

import android.content.Context;
import android.content.SharedPreferences;

/** Mirror of the web timer, stored natively so the notification, alarm and widget work while the app is closed. */
final class TimerState {

    static final String PREFS = "upboard_native";

    boolean active;
    boolean running;
    boolean completed;
    String mode = "pomodoro"; // pomodoro | stopwatch
    String phase = "focus"; // focus | shortBreak | longBreak
    String title = "";
    long accumMs;
    long startedAtMs;
    int targetSec;

    static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static TimerState load(Context c) {
        SharedPreferences p = prefs(c);
        TimerState s = new TimerState();
        s.active = p.getBoolean("t_active", false);
        s.running = p.getBoolean("t_running", false);
        s.completed = p.getBoolean("t_completed", false);
        s.mode = p.getString("t_mode", "pomodoro");
        s.phase = p.getString("t_phase", "focus");
        s.title = p.getString("t_title", "");
        s.accumMs = p.getLong("t_accum", 0L);
        s.startedAtMs = p.getLong("t_started", 0L);
        s.targetSec = p.getInt("t_target", 0);
        return s;
    }

    void save(Context c) {
        prefs(c)
            .edit()
            .putBoolean("t_active", active)
            .putBoolean("t_running", running)
            .putBoolean("t_completed", completed)
            .putString("t_mode", mode)
            .putString("t_phase", phase)
            .putString("t_title", title)
            .putLong("t_accum", accumMs)
            .putLong("t_started", startedAtMs)
            .putInt("t_target", targetSec)
            .commit();
    }

    boolean isCountdown() {
        return "pomodoro".equals(mode) && targetSec > 0;
    }

    long elapsedMs(long now) {
        long e = accumMs;
        if (running && startedAtMs > 0) e += Math.max(0L, now - startedAtMs);
        return e;
    }

    long remainingMs(long now) {
        return Math.max(0L, targetSec * 1000L - elapsedMs(now));
    }

    String phaseLabel() {
        if ("stopwatch".equals(mode)) return "Stopwatch";
        if ("shortBreak".equals(phase)) return "Short break";
        if ("longBreak".equals(phase)) return "Long break";
        return "Focus";
    }

    boolean isBreak() {
        return "pomodoro".equals(mode) && !"focus".equals(phase);
    }

    static String formatClock(long ms) {
        long total = Math.max(0L, ms / 1000L);
        long h = total / 3600, m = (total % 3600) / 60, s = total % 60;
        return h > 0 ? String.format(java.util.Locale.US, "%d:%02d:%02d", h, m, s) : String.format(java.util.Locale.US, "%02d:%02d", m, s);
    }
}
