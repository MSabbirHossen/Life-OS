package com.msabbirhossen.lifeos;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives what the home screen widget shows (src/utils/widget.js) and redraws it. */
@CapacitorPlugin(name = "LifeWidget")
public class WidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("data is missing");
            return;
        }
        LifeWidget.save(getContext(), data);
        call.resolve();
    }
}
