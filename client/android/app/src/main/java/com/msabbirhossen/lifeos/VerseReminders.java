package com.msabbirhossen.lifeos;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Shows the verse and hadith notifications at their times. "Mark as read" keeps
 * the text's id here until the app takes it, and does not open the app.
 */
public class VerseReminders extends BroadcastReceiver {

    private static final String SHOW = "com.msabbirhossen.lifeos.SHOW_VERSE";
    private static final String READ = "com.msabbirhossen.lifeos.READ_VERSE";
    // Also in src/utils/verses.js.
    private static final String CHANNEL = "verses";
    private static final int FIRST_ID = 40000;
    private static final int MOST = 100;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            // Android forgets alarms when it restarts.
            setAlarms(context);
        } else if (SHOW.equals(action)) {
            show(context, intent);
        } else if (READ.equals(action)) {
            String item = intent.getStringExtra("item");
            keepRead(context, item);
            context.getSystemService(NotificationManager.class).cancel(item, FIRST_ID);
            VersesPlugin.tellApp();
        }
    }

    static void replace(Context context, JSONArray notifications, String channel, String read) throws JSONException {
        for (int i = 0; i < notifications.length(); i++) {
            JSONObject n = notifications.getJSONObject(i);
            n.getLong("at");
            n.getString("item");
        }
        context
            .getSystemService(NotificationManager.class)
            .createNotificationChannel(new NotificationChannel(CHANNEL, channel, NotificationManager.IMPORTANCE_HIGH));
        store(context).edit().putString("coming", notifications.toString()).putString("read", read).apply();
        setAlarms(context);
    }

    private static void setAlarms(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        JSONArray coming = list(context, "coming");
        long now = System.currentTimeMillis();
        for (int i = 0; i < MOST; i++) {
            JSONObject n = coming.optJSONObject(i);
            Intent intent = new Intent(context, VerseReminders.class).setAction(SHOW);
            if (n == null || n.optLong("at") <= now) {
                PendingIntent old = PendingIntent.getBroadcast(
                    context, FIRST_ID + i, intent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (old != null) alarms.cancel(old);
                continue;
            }
            for (String key : new String[] { "item", "title", "body", "largeBody" }) intent.putExtra(key, n.optString(key));
            // The time is random anyway, so it need not be exact.
            alarms.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                n.optLong("at"),
                PendingIntent.getBroadcast(context, FIRST_ID + i, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
            );
        }
    }

    private static void show(Context context, Intent intent) {
        String item = intent.getStringExtra("item");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        JSONObject page = new JSONObject();
        try {
            page.put("path", "/reflect").put("item", item);
        } catch (JSONException ignored) {
            // Only text goes in.
        }
        PendingIntent read = PendingIntent.getBroadcast(
            context,
            item.hashCode(),
            new Intent(context, VerseReminders.class).setAction(READ).putExtra("item", item),
            flags
        );
        context
            .getSystemService(NotificationManager.class)
            .notify(
                // By text, so a new one does not replace one that is still unread.
                item,
                FIRST_ID,
                new NotificationCompat.Builder(context, CHANNEL)
                    .setSmallIcon(R.drawable.ic_stat_lifeos)
                    .setColor(0xFF4B3FD1)
                    .setContentTitle(intent.getStringExtra("title"))
                    .setContentText(intent.getStringExtra("body"))
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(intent.getStringExtra("largeBody")))
                    .setContentIntent(PendingIntent.getActivity(context, item.hashCode(), openIntent(context, FIRST_ID, page), flags))
                    .addAction(0, store(context).getString("read", ""), read)
                    .setAutoCancel(true)
                    .build()
            );
    }

    /** Opens the app like a tap on the notifications plugin's own ones, so the page gets the same event. */
    static Intent openIntent(Context context, int id, JSONObject extra) {
        String notification = "{}";
        try {
            notification = new JSONObject().put("id", id).put("extra", extra).toString();
        } catch (JSONException ignored) {
            // Only text goes in.
        }
        return new Intent(context, MainActivity.class)
            .setAction(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            // The plugin's names (LocalNotificationManager.kt), its spelling included.
            .putExtra("LocalNotificationId", id)
            .putExtra("LocalNotificationUserAction", "tap")
            .putExtra("LocalNotficationObject", notification);
    }

    private static synchronized void keepRead(Context context, String item) {
        try {
            JSONArray reads = list(context, "reads");
            reads.put(new JSONObject().put("item", item).put("at", System.currentTimeMillis()));
            // Written at once: Android may stop the app right after this.
            store(context).edit().putString("reads", reads.toString()).commit();
        } catch (JSONException ignored) {
            // Only text and a number go in.
        }
    }

    static synchronized JSONArray takeReads(Context context) {
        JSONArray reads = list(context, "reads");
        store(context).edit().remove("reads").commit();
        return reads;
    }

    private static JSONArray list(Context context, String key) {
        try {
            return new JSONArray(store(context).getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences("lifeos_verses", Context.MODE_PRIVATE);
    }
}
