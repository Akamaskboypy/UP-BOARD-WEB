package io.github.akamaskboypy.upboard;

import static org.junit.Assert.assertEquals;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.junit.Test;

/** The timer state the web app sends must reach the native side unchanged, start time included. */
public class TimerUpdateParsingTest {

    private static PluginCall call(String json) throws Exception {
        return new PluginCall(null, "StudyApp", "1", "updateTimer", new JSObject(json));
    }

    @Test
    public void startTimeSurvivesTheBridge() throws Exception {
        // Date.now() does not fit in an int, so the JSON parser makes it a Long
        PluginCall c = call("{\"startedAtMs\":1766123456789,\"accumMs\":301000,\"targetSec\":1500}");
        assertEquals(0d, c.getDouble("startedAtMs", 0d), 0d); // why getDouble can't be used
        assertEquals(1766123456789L, StudyAppPlugin.wholeNumber(c, "startedAtMs"));
        assertEquals(301000L, StudyAppPlugin.wholeNumber(c, "accumMs"));
        assertEquals(1500L, StudyAppPlugin.wholeNumber(c, "targetSec"));
    }

    @Test
    public void decimalsAndMissingValues() throws Exception {
        PluginCall c = call("{\"accumMs\":4000000000.0,\"startedAtMs\":null,\"title\":\"x\"}");
        assertEquals(4000000000L, StudyAppPlugin.wholeNumber(c, "accumMs"));
        assertEquals(0L, StudyAppPlugin.wholeNumber(c, "startedAtMs"));
        assertEquals(0L, StudyAppPlugin.wholeNumber(c, "title"));
        assertEquals(0L, StudyAppPlugin.wholeNumber(c, "targetSec"));
    }
}
