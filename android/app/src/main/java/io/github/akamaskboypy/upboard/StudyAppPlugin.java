package io.github.akamaskboypy.upboard;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import androidx.core.app.NotificationManagerCompat;
import java.lang.ref.WeakReference;
import org.json.JSONArray;
import org.json.JSONException;

/** Bridge between the web app and the native timer notification, widget and reminders. */
@CapacitorPlugin(
    name = "StudyApp",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class StudyAppPlugin extends Plugin {

    private static final String EVENT = "nativeAction";
    private static final String PENDING_KEY = "pending_actions";
    private static WeakReference<StudyAppPlugin> instance = new WeakReference<>(null);

    @Override
    public void load() {
        instance = new WeakReference<>(this);
        Notifications.ensureChannels(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        if (instance.get() == this) instance = new WeakReference<>(null);
        super.handleOnDestroy();
    }

    // ---------------------------------------------------------------- events to the web app

    private static JSObject toJs(String action, long atMs, TimerState s) {
        JSObject o = new JSObject();
        o.put("action", action);
        o.put("atMs", atMs);
        if (s != null) o.put("timer", timerToJs(s));
        return o;
    }

    private static JSObject timerToJs(TimerState s) {
        JSObject t = new JSObject();
        t.put("active", s.active);
        t.put("running", s.running);
        t.put("completed", s.completed);
        t.put("mode", s.mode);
        t.put("phase", s.phase);
        t.put("accumMs", s.accumMs);
        t.put("startedAtMs", s.startedAtMs);
        t.put("targetSec", s.targetSec);
        return t;
    }

    /** Send an action to the web app now, or keep it until the app is opened again. */
    static void dispatch(Context c, String action, long atMs, TimerState snapshot) {
        JSObject data = toJs(action, atMs, snapshot);
        StudyAppPlugin p = instance.get();
        if (p != null && p.getBridge() != null) {
            p.notifyListeners(EVENT, data, true);
            return;
        }
        SharedPreferences prefs = TimerState.prefs(c);
        try {
            JSONArray arr = new JSONArray(prefs.getString(PENDING_KEY, "[]"));
            arr.put(data);
            while (arr.length() > 20) arr.remove(0);
            prefs.edit().putString(PENDING_KEY, arr.toString()).commit();
        } catch (JSONException ignored) {
            prefs.edit().remove(PENDING_KEY).commit();
        }
    }

    // ---------------------------------------------------------------- timer

    /**
     * A number sent from the web app, as a long. Not call.getDouble/getInt: the JSON parser turns a
     * whole number that doesn't fit in an int (any timestamp, like Date.now()) into a Long, and those
     * return the default for a Long. That read every start time as 0, so the Pomodoro restarted "now"
     * whenever the reopened app sent its state back.
     */
    static long wholeNumber(PluginCall call, String key) {
        Object v = call.getData().opt(key);
        return v instanceof Number ? ((Number) v).longValue() : 0L;
    }

    @PluginMethod
    public void updateTimer(PluginCall call) {
        Context c = getContext();
        TimerState s = new TimerState();
        s.active = Boolean.TRUE.equals(call.getBoolean("active", false));
        s.running = s.active && Boolean.TRUE.equals(call.getBoolean("running", false));
        s.completed = false;
        s.mode = "stopwatch".equals(call.getString("mode")) ? "stopwatch" : "pomodoro";
        String phase = call.getString("phase", "focus");
        s.phase = "shortBreak".equals(phase) || "longBreak".equals(phase) ? phase : "focus";
        s.title = call.getString("title", "");
        s.accumMs = Math.max(0L, wholeNumber(call, "accumMs"));
        s.startedAtMs = s.running ? Math.max(0L, wholeNumber(call, "startedAtMs")) : 0L;
        if (s.running && s.startedAtMs == 0L) s.startedAtMs = System.currentTimeMillis();
        s.targetSec = "pomodoro".equals(s.mode) ? (int) Math.max(0L, Math.min(86400L, wholeNumber(call, "targetSec"))) : 0;
        s.save(c);
        Alarms.syncTimerEnd(c, s);
        TimerService.refresh(c);
        call.resolve();
    }

    /** Current native timer state plus any actions taken while the web app was not running (cleared once read). */
    @PluginMethod
    public void getTimerState(PluginCall call) {
        Context c = getContext();
        SharedPreferences prefs = TimerState.prefs(c);
        JSArray pending = new JSArray();
        try {
            JSONArray arr = new JSONArray(prefs.getString(PENDING_KEY, "[]"));
            for (int i = 0; i < arr.length(); i++) pending.put(arr.get(i));
        } catch (JSONException ignored) {
            // Corrupt list: ignore it
        }
        prefs.edit().remove(PENDING_KEY).commit();
        JSObject ret = new JSObject();
        ret.put("timer", timerToJs(TimerState.load(c)));
        ret.put("pending", pending);
        call.resolve(ret);
    }

    // ---------------------------------------------------------------- status bar chip (Live Updates)

    /** Whether the running timer can show as a status bar chip: Android 16+ and allowed by the user. */
    @PluginMethod
    public void getLiveUpdateStatus(PluginCall call) {
        JSObject ret = new JSObject();
        boolean supported = Build.VERSION.SDK_INT >= 36;
        ret.put("supported", supported);
        ret.put("allowed", supported && NotificationManagerCompat.from(getContext()).canPostPromotedNotifications());
        call.resolve(ret);
    }

    /** Opens the system screen where Live Updates are turned on or off for this app. */
    @PluginMethod
    public void openLiveUpdateSettings(PluginCall call) {
        Context c = getContext();
        String action = Build.VERSION.SDK_INT >= 36
            ? Settings.ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS
            : Settings.ACTION_APP_NOTIFICATION_SETTINGS;
        Intent i = new Intent(action).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            c.startActivity(i);
        } catch (ActivityNotFoundException e) {
            // Not every device has the Live Updates screen: fall back to the app's notification settings
            c.startActivity(
                new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName())
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            );
        }
        call.resolve();
    }

    // ---------------------------------------------------------------- widget

    @PluginMethod
    public void updateWidget(PluginCall call) {
        Context c = getContext();
        TimerState.prefs(c)
            .edit()
            .putString("w_date", call.getString("date", ""))
            .putInt("w_today_min", Math.max(0, call.getInt("todayMinutes", 0)))
            .putInt("w_streak", Math.max(0, call.getInt("streakDays", 0)))
            .putString("w_last_study", call.getString("lastStudyDate", ""))
            .putInt("w_ready_pct", Math.max(0, call.getInt("readinessPct", 0)))
            .putInt("w_done", Math.max(0, call.getInt("doneChapters", 0)))
            .putInt("w_total", Math.max(0, call.getInt("totalChapters", 0)))
            .apply();
        StudyWidgetProvider.updateAll(c);
        call.resolve();
    }

    // ---------------------------------------------------------------- reminders

    @PluginMethod
    public void setDailyReminder(PluginCall call) {
        Context c = getContext();
        int hour = Math.max(0, Math.min(23, call.getInt("hour", 18)));
        int minute = Math.max(0, Math.min(59, call.getInt("minute", 0)));
        TimerState.prefs(c)
            .edit()
            .putBoolean("r_enabled", Boolean.TRUE.equals(call.getBoolean("enabled", false)))
            .putInt("r_hour", hour)
            .putInt("r_minute", minute)
            .commit();
        ReminderReceiver.schedule(c);
        call.resolve();
    }

    @PluginMethod
    public void getDailyReminder(PluginCall call) {
        SharedPreferences p = TimerState.prefs(getContext());
        JSObject ret = new JSObject();
        ret.put("enabled", p.getBoolean("r_enabled", false));
        ret.put("hour", p.getInt("r_hour", 18));
        ret.put("minute", p.getInt("r_minute", 0));
        call.resolve(ret);
    }

    // ---------------------------------------------------------------- theme

    /** Colour of the area behind the status and navigation bars (the app is padded away from them). */
    @PluginMethod
    public void setWindowBackground(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("color", "#000000"));
        } catch (IllegalArgumentException e) {
            call.reject("Invalid color");
            return;
        }
        getActivity()
            .runOnUiThread(() -> {
                getActivity().getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(color));
                getActivity().getWindow().getDecorView().setBackgroundColor(color);
            });
        call.resolve();
    }

    // ---------------------------------------------------------------- focus mode

    @PluginMethod
    public void setKeepScreenOn(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        getActivity()
            .runOnUiThread(() -> {
                if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        call.resolve();
    }
}
