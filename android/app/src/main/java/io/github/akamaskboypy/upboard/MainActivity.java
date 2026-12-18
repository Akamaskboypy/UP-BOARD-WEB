package io.github.akamaskboypy.upboard;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    static final String ACTION_OPEN_APP = "io.github.akamaskboypy.upboard.OPEN_APP";
    static final String ACTION_OPEN_TIMER = "io.github.akamaskboypy.upboard.OPEN_TIMER";
    static final String ACTION_START_FOCUS = "io.github.akamaskboypy.upboard.START_FOCUS";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(StudyAppPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (savedInstanceState == null) handleLaunchIntent(getIntent());
    }

    /** True while the app is on screen: the web timer then completes Pomodoros itself (with its own chime). */
    static volatile boolean isInForeground = false;

    @Override
    public void onResume() {
        super.onResume();
        isInForeground = true;
    }

    @Override
    public void onPause() {
        isInForeground = false;
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleLaunchIntent(intent);
    }

    private void handleLaunchIntent(Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        long now = System.currentTimeMillis();
        if (ACTION_OPEN_TIMER.equals(intent.getAction())) {
            StudyAppPlugin.dispatch(this, "open_timer", now, null);
        } else if (ACTION_START_FOCUS.equals(intent.getAction())) {
            StudyAppPlugin.dispatch(this, "start_focus", now, null);
        }
    }
}
