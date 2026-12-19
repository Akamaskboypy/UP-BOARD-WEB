package io.github.akamaskboypy.upboard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Handles the Pause / Resume / Finish notification buttons and the Pomodoro end alarm. */
public class TimerActionReceiver extends BroadcastReceiver {

    static final String ACTION_PAUSE = "io.github.akamaskboypy.upboard.TIMER_PAUSE";
    static final String ACTION_RESUME = "io.github.akamaskboypy.upboard.TIMER_RESUME";
    static final String ACTION_FINISH = "io.github.akamaskboypy.upboard.TIMER_FINISH";
    static final String ACTION_TIMER_END = "io.github.akamaskboypy.upboard.TIMER_END";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        Context c = context.getApplicationContext();
        TimerState s = TimerState.load(c);
        long now = System.currentTimeMillis();

        switch (intent.getAction()) {
            case ACTION_PAUSE:
                if (!s.active || !s.running) return;
                s.accumMs = s.elapsedMs(now);
                if (s.isCountdown()) s.accumMs = Math.min(s.accumMs, s.targetSec * 1000L);
                s.running = false;
                s.startedAtMs = 0L;
                s.save(c);
                Alarms.syncTimerEnd(c, s);
                TimerService.refresh(c);
                StudyAppPlugin.dispatch(c, "pause", now, s);
                break;
            case ACTION_RESUME:
                if (!s.active || s.running || s.completed) return;
                s.running = true;
                s.startedAtMs = now;
                s.save(c);
                Alarms.syncTimerEnd(c, s);
                TimerService.refresh(c);
                StudyAppPlugin.dispatch(c, "resume", now, s);
                break;
            case ACTION_FINISH: {
                if (!s.active) return;
                long elapsed = s.elapsedMs(now);
                if (s.isCountdown()) elapsed = Math.min(elapsed, s.targetSec * 1000L);
                TimerState snapshot = TimerState.load(c);
                // A Pomodoro that already completed was logged by its completion: finishing only dismisses it
                snapshot.accumMs = s.completed ? 0L : elapsed;
                snapshot.running = false;
                s.active = false;
                s.running = false;
                s.completed = false;
                s.accumMs = 0L;
                s.startedAtMs = 0L;
                s.save(c);
                Alarms.syncTimerEnd(c, s);
                TimerService.refresh(c);
                StudyAppPlugin.dispatch(c, "finish", now, snapshot);
                break;
            }
            case ACTION_TIMER_END:
                if (!s.active || !s.running || !s.isCountdown()) return;
                if (MainActivity.isInForeground) {
                    // The open app completes it and plays its chime; check again shortly in case it was just closed
                    Alarms.retryTimerEnd(c, now + 5000L);
                    return;
                }
                if (s.remainingMs(now) > 1500L) {
                    // Alarm fired early (e.g. inexact alarm); schedule again
                    Alarms.syncTimerEnd(c, s);
                    return;
                }
                s.accumMs = s.targetSec * 1000L;
                s.running = false;
                s.startedAtMs = 0L;
                s.completed = true;
                s.save(c);
                TimerService.refresh(c);
                if (s.isBreak()) {
                    Notifications.postAlert(c, "Break over", "Time to get back to studying");
                } else {
                    Notifications.postAlert(c, "Focus session complete ✓", (s.title == null || s.title.isEmpty() ? "Great work" : s.title) + " · take a short break");
                }
                StudyAppPlugin.dispatch(c, "complete", now, s);
                break;
            default:
                break;
        }
    }
}
