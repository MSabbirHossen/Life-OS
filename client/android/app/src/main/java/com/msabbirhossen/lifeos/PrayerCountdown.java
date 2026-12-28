package com.msabbirhossen.lifeos;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The notification that stays in the panel and counts down to the next prayer. Android
 * keeps it there and runs the countdown while the app is closed; LifeWidget redraws it
 * when a prayer starts and after a restart.
 */
class PrayerCountdown {

    private static final String CHANNEL = "prayer_countdown";
    // Posted with a tag: a tap makes the notifications plugin remove the untagged one with this id.
    private static final String TAG = "countdown";
    private static final int ID = 32000;

    static boolean isOn(JSONObject data) {
        return data != null && data.optBoolean("countdown");
    }

    /** Shows it with the next prayer, or takes it away when it is switched off. */
    static void refresh(Context context, JSONObject data, long now) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (!isOn(data) || data.optString("city").isEmpty()) {
            manager.cancel(TAG, ID);
            return;
        }
        // Low: no sound, and it does not pop up.
        NotificationChannel channel = new NotificationChannel(CHANNEL, LifeWidget.label(data, "countdown"), NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(channel);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_lifeos)
            .setColor(0xFF4B3FD1)
            .setSubText(data.optString("city"))
            .setContentIntent(open(context, 0, null))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setShowWhen(false);

        JSONArray prayers = LifeWidget.nextPrayers(data, now);
        if (prayers == null) {
            // The app has not been opened for a month.
            builder.setContentTitle(LifeWidget.label(data, "open"));
        } else {
            JSONObject next = prayers.optJSONObject(LifeWidget.nextIndex(prayers, now));
            String title = LifeWidget.label(data, "next") + " · " + next.optString("name");
            builder
                .setContentTitle(title)
                .setContentText(next.optString("time"))
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setCustomContentView(draw(context, R.layout.prayer_countdown_small, data, title, next, now))
                .setCustomBigContentView(draw(context, R.layout.prayer_countdown, data, title, next, now))
                .addAction(0, LifeWidget.label(data, "adhkar"), open(context, 1, "adhkar"))
                .addAction(0, LifeWidget.label(data, "times"), open(context, 0, null));
        }
        // Does nothing while notifications are not allowed.
        manager.notify(TAG, ID, builder.build());
    }

    private static RemoteViews draw(Context context, int layout, JSONObject data, String title, JSONObject next, long now) {
        RemoteViews views = new RemoteViews(context.getPackageName(), layout);
        views.setInt(R.id.countdown_root, "setLayoutDirection", data.optBoolean("rtl") ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        views.setTextViewText(R.id.countdown_title, title);
        views.setTextViewText(R.id.countdown_time, next.optString("time"));
        views.setChronometer(R.id.countdown_left, SystemClock.elapsedRealtime() + next.optLong("at") - now, "-%s", true);
        views.setChronometerCountDown(R.id.countdown_left, true);
        return views;
    }

    private static PendingIntent open(Context context, int request, String section) {
        JSONObject extra = new JSONObject();
        try {
            extra.put("path", "/islamic").putOpt("section", section);
        } catch (JSONException ignored) {
            // Only text goes in.
        }
        return PendingIntent.getActivity(
            context,
            ID + request,
            VerseReminders.openIntent(context, ID, extra),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
