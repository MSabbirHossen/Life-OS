package com.msabbirhossen.lifeos;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetPlugin.class);
        registerPlugin(VersesPlugin.class);
        registerPlugin(CalendarPlugin.class);
        // Android is bringing the app back: the event that once opened it was dealt with then.
        if (savedInstanceState != null && CalendarPlugin.isEvent(getIntent())) setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onStart() {
        super.onStart();
        // At once, from what was saved last: some phones block the redraw after a restart or an update.
        LifeWidget.refresh(this);
    }
}
