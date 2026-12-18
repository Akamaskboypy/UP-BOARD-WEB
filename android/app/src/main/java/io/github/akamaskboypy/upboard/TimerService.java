package io.github.akamaskboypy.upboard;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/** Keeps the study timer alive (and visible as a notification) while the app is in the background or closed. */
public class TimerService extends Service {

    static volatile boolean isRunning = false;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        TimerState s = TimerState.load(this);
        if (!s.active || s.completed) {
            stopSelfCleanly();
            return START_NOT_STICKY;
        }
        Notification n = Notifications.buildTimer(this, s);
        int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
        try {
            ServiceCompat.startForeground(this, Notifications.ID_TIMER, n, type);
            isRunning = true;
        } catch (Exception e) {
            // Could not enter the foreground (e.g. started from the background): fall back to a plain notification
            postPlain(this, n);
            stopSelf();
            return START_NOT_STICKY;
        }
        return START_STICKY;
    }

    private void stopSelfCleanly() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        isRunning = false;
        stopSelf();
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private static void postPlain(Context c, Notification n) {
        try {
            NotificationManagerCompat.from(c).notify(Notifications.ID_TIMER, n);
        } catch (SecurityException ignored) {
            // Notification permission revoked
        }
    }

    /** Re-render the timer notification and widget from the saved TimerState. */
    static void refresh(Context c) {
        Context app = c.getApplicationContext();
        TimerState s = TimerState.load(app);
        if (!s.active || s.completed) {
            // A finished Pomodoro is announced by its own alert notification instead
            app.stopService(new Intent(app, TimerService.class));
            NotificationManagerCompat.from(app).cancel(Notifications.ID_TIMER);
            isRunning = false;
        } else if (isRunning) {
            postPlain(app, Notifications.buildTimer(app, s));
        } else {
            try {
                ContextCompat.startForegroundService(app, new Intent(app, TimerService.class));
            } catch (Exception e) {
                postPlain(app, Notifications.buildTimer(app, s));
            }
        }
        StudyWidgetProvider.updateAll(app);
    }
}
