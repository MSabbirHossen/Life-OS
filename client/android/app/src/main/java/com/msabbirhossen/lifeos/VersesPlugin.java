package com.msabbirhossen.lifeos;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/** The verse and hadith notifications (src/utils/nativeVerses.js); VerseReminders shows them. */
@CapacitorPlugin(name = "LifeVerses")
public class VersesPlugin extends Plugin {

    private static VersesPlugin open;

    @Override
    public void load() {
        open = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (open == this) open = null;
    }

    /** One was marked as read while the app is running. */
    static void tellApp() {
        if (open != null) open.notifyListeners("read", new JSObject());
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray notifications = call.getArray("notifications");
        if (notifications == null) {
            call.reject("notifications are missing");
            return;
        }
        try {
            VerseReminders.replace(getContext(), notifications, call.getString("channel", ""), call.getString("read", ""));
            call.resolve();
        } catch (JSONException e) {
            call.reject("notifications are not valid", e);
        }
    }

    @PluginMethod
    public void takeReads(PluginCall call) {
        JSObject result = new JSObject();
        result.put("reads", VerseReminders.takeReads(getContext()));
        call.resolve(result);
    }
}
