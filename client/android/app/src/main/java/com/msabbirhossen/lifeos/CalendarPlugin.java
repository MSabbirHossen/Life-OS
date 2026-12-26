package com.msabbirhossen.lifeos;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.CalendarContract;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Takes the events other apps ask a calendar to add, and .ics files
 * (src/utils/nativeEvents.js). Nothing is saved here: the app shows the event in
 * its form, and the user decides.
 */
@CapacitorPlugin(name = "LifeCalendar")
public class CalendarPlugin extends Plugin {

    private static final int MAX_BYTES = 1024 * 1024;

    private Intent waiting;

    static boolean isEvent(Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (Intent.ACTION_INSERT.equals(action) || Intent.ACTION_EDIT.equals(action)) return true;
        return (Intent.ACTION_VIEW.equals(action) || Intent.ACTION_SEND.equals(action)) && fileOf(intent) != null;
    }

    /** Capacitor also calls this with the intent that starts the app. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        // Opened again from the recent apps: that event was dealt with before.
        if (!isEvent(intent) || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        synchronized (this) {
            waiting = intent;
        }
        notifyListeners("event", new JSObject());
    }

    @PluginMethod
    public void take(PluginCall call) {
        Intent intent;
        synchronized (this) {
            intent = waiting;
            waiting = null;
        }
        JSObject result = new JSObject();
        if (intent != null) result.put("event", read(intent));
        call.resolve(result);
    }

    private JSObject read(Intent intent) {
        JSObject event = new JSObject();
        try {
            Uri file = fileOf(intent);
            if (file != null) {
                event.put("ics", text(file));
                return event;
            }
            Bundle extras = intent.getExtras();
            if (extras == null) return event;
            event.put("title", extras.getString(CalendarContract.Events.TITLE));
            event.put("notes", extras.getString(CalendarContract.Events.DESCRIPTION));
            event.put("location", extras.getString(CalendarContract.Events.EVENT_LOCATION));
            event.put("rrule", extras.getString(CalendarContract.Events.RRULE));
            event.put("begin", extras.getLong(CalendarContract.EXTRA_EVENT_BEGIN_TIME, 0));
            event.put("end", extras.getLong(CalendarContract.EXTRA_EVENT_END_TIME, 0));
            event.put("allDay", extras.getBoolean(CalendarContract.EXTRA_EVENT_ALL_DAY, false));
        } catch (IOException | RuntimeException e) {
            // Another app's data: a file that is gone or not ours to read, or broken extras.
            event = new JSObject();
            event.put("failed", true);
        }
        return event;
    }

    private String text(Uri file) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(file)) {
            if (in == null) throw new IOException("empty");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            for (int n; (n = in.read(buffer)) > 0; ) {
                out.write(buffer, 0, n);
                if (out.size() > MAX_BYTES) throw new IOException("too large");
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** The shared or opened file. Only content:, so no app can point this at Life OS's own files. */
    private static Uri fileOf(Intent intent) {
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) uri = intent.getData();
        else if (Intent.ACTION_SEND.equals(intent.getAction())) {
            try {
                Object stream = intent.getExtras() == null ? null : intent.getExtras().get(Intent.EXTRA_STREAM);
                if (stream instanceof Uri) uri = (Uri) stream;
            } catch (RuntimeException ignored) {
                // Extras this app cannot read.
            }
        }
        return uri != null && "content".equals(uri.getScheme()) ? uri : null;
    }
}
