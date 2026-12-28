package com.msabbirhossen.lifeos;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Home screen widget: Hijri date, prayer times and the next reminders. The app
 * prepares all texts (src/utils/widgetData.js); this class only picks what is current.
 */
public class LifeWidget extends AppWidgetProvider {

    private static final String PREFS = "lifeos_widget";
    private static final String KEY = "data";
    private static final String REFRESH = "com.msabbirhossen.lifeos.REFRESH_WIDGETS";
    private static final long HAND_STEP = 10 * 60 * 1000;
    private static final int[] PRAYERS = { R.id.prayer1, R.id.prayer2, R.id.prayer3, R.id.prayer4, R.id.prayer5 };
    private static final int[] NAMES = { R.id.name1, R.id.name2, R.id.name3, R.id.name4, R.id.name5 };
    private static final int[] TIMES = { R.id.time1, R.id.time2, R.id.time3, R.id.time4, R.id.time5 };
    private static final int[] REMINDERS = { R.id.reminder1, R.id.reminder2, R.id.reminder3 };
    private static final int[] TITLES = { R.id.title1, R.id.title2, R.id.title3 };
    private static final int[] DETAILS = { R.id.detail1, R.id.detail2, R.id.detail3 };

    static void save(Context context, String data) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, data).apply();
        refresh(context);
    }

    /** Redraws both widgets and the countdown notification, and plans the next redraw while one is in use. */
    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, LifeWidget.class));
        int[] clocks = manager.getAppWidgetIds(new ComponentName(context, PrayerClock.class));
        long now = System.currentTimeMillis();
        JSONObject data = load(context);
        PrayerCountdown.refresh(context, data, now);
        if (ids.length == 0 && clocks.length == 0 && !PrayerCountdown.isOn(data)) {
            context.getSystemService(AlarmManager.class).cancel(updateIntent(context));
            return;
        }
        for (int id : ids) manager.updateAppWidget(id, draw(context, data, now, manager.getAppWidgetOptions(id)));
        for (int id : clocks) manager.updateAppWidget(id, PrayerClock.draw(context, data, now, manager.getAppWidgetOptions(id)));
        scheduleNext(context, data, now, clocks.length > 0);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (
            REFRESH.equals(action) ||
            Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action) ||
            // Android forgets alarms and notifications when it restarts or the app is updated.
            Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
        ) {
            refresh(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        refresh(context);
    }

    @Override
    public void onDisabled(Context context) {
        refresh(context);
    }

    private static JSONObject load(Context context) {
        String text = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if (text == null) return null;
        try {
            return new JSONObject(text);
        } catch (JSONException e) {
            Log.e("LifeWidget", "Unreadable widget data", e);
            return null;
        }
    }

    private static RemoteViews draw(Context context, JSONObject data, long now, Bundle options) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.life_widget);
        views.setOnClickPendingIntent(R.id.widget, openApp(context));

        JSONObject today = data == null ? null : dayOf(data, now);
        views.setViewVisibility(R.id.content, today == null ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.message, today == null ? View.VISIBLE : View.GONE);
        if (today == null) {
            views.setTextViewText(R.id.message, data == null ? context.getString(R.string.widget_setup) : label(data, "open"));
            return views;
        }

        views.setInt(R.id.widget, "setLayoutDirection", data.optBoolean("rtl") ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        String city = data.optString("city");
        views.setTextViewText(R.id.hijri, today.optString("hijri"));
        views.setTextViewText(R.id.gregorian, today.optString("gregorian") + (city.isEmpty() ? "" : " · " + city));
        drawPrayers(context, views, data, now);
        drawReminders(views, data, now, options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180));
        return views;
    }

    static PendingIntent openApp(Context context) {
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** The prayers of the next prayer's day (tomorrow's after Isha), or null. */
    static JSONArray nextPrayers(JSONObject data, long now) {
        JSONArray days = data.optJSONArray("days");
        for (int d = 0; days != null && d < days.length(); d++) {
            JSONArray prayers = days.optJSONObject(d).optJSONArray("prayers");
            if (nextIndex(prayers, now) >= 0) return prayers;
        }
        return null;
    }

    static class CurrentPrayer {
        final String name;
        final long until;

        CurrentPrayer(String name, long until) {
            this.name = name;
            this.until = until;
        }
    }

    /** The prayer whose time it is, as its name and end, or null between prayers. Isha can last past 12 am. */
    static CurrentPrayer currentPrayer(JSONObject data, long now) {
        JSONArray days = data.optJSONArray("days");
        for (int d = 0; days != null && d < days.length(); d++) {
            JSONArray arcs = days.optJSONObject(d).optJSONArray("arcs"), prayers = days.optJSONObject(d).optJSONArray("prayers");
            for (int i = 0; arcs != null && prayers != null && i < arcs.length() && i < prayers.length(); i++) {
                long to = arcs.optJSONObject(i).optLong("to");
                if (arcs.optJSONObject(i).optLong("from") <= now && now < to) {
                    return new CurrentPrayer(prayers.optJSONObject(i).optString("name"), to);
                }
            }
        }
        return null;
    }

    static int nextIndex(JSONArray prayers, long now) {
        for (int i = 0; prayers != null && i < prayers.length(); i++) {
            if (prayers.optJSONObject(i).optLong("at") > now) return i;
        }
        return -1;
    }

    private static void drawPrayers(Context context, RemoteViews views, JSONObject data, long now) {
        JSONArray prayers = nextPrayers(data, now);
        int next = nextIndex(prayers, now);
        boolean found = next >= 0;
        views.setViewVisibility(R.id.prayers, found ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.next_group, found ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.no_prayers, found ? View.GONE : View.VISIBLE);
        if (!found) {
            views.setTextViewText(R.id.no_prayers, label(data, data.optString("city").isEmpty() ? "chooseCity" : "open"));
            return;
        }

        JSONObject prayer = prayers.optJSONObject(next);
        views.setTextViewText(R.id.next, prayer.optString("name") + " " + prayer.optString("time"));
        views.setChronometer(R.id.countdown, SystemClock.elapsedRealtime() + prayer.optLong("at") - now, null, true);
        views.setChronometerCountDown(R.id.countdown, true);
        for (int i = 0; i < PRAYERS.length && i < prayers.length(); i++) {
            JSONObject p = prayers.optJSONObject(i);
            int color = context.getColor(i == next ? R.color.widget_on_highlight : R.color.widget_text);
            views.setTextViewText(NAMES[i], p.optString("name"));
            views.setTextViewText(TIMES[i], p.optString("time"));
            views.setTextColor(NAMES[i], color);
            views.setTextColor(TIMES[i], color);
            views.setInt(PRAYERS[i], "setBackgroundResource", i == next ? R.drawable.widget_prayer_next : R.drawable.widget_prayer);
        }
    }

    private static void drawReminders(RemoteViews views, JSONObject data, long now, int heightDp) {
        int room = heightDp < 150 ? 0 : heightDp < 200 ? 1 : 3;
        int shown = 0;
        Set<String> titles = new HashSet<>();
        JSONArray list = data.optJSONArray("reminders");
        for (int i = 0; list != null && i < list.length() && shown < room; i++) {
            JSONObject reminder = list.optJSONObject(i);
            // One that repeats is listed once.
            if (reminder.optLong("at") <= now || !titles.add(reminder.optString("title"))) continue;
            views.setTextViewText(TITLES[shown], reminder.optString("title"));
            views.setTextViewText(DETAILS[shown], reminder.optString("detail"));
            shown++;
        }
        for (int i = 0; i < REMINDERS.length; i++) views.setViewVisibility(REMINDERS[i], i < shown ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.no_reminders, room > 0 && shown == 0 ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.no_reminders, label(data, "noReminders"));
    }

    static JSONObject dayOf(JSONObject data, long now) {
        String date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
        JSONArray days = data.optJSONArray("days");
        for (int i = 0; days != null && i < days.length(); i++) {
            if (date.equals(days.optJSONObject(i).optString("date"))) return days.optJSONObject(i);
        }
        return null;
    }

    static String label(JSONObject data, String key) {
        JSONObject labels = data.optJSONObject("labels");
        return labels == null ? "" : labels.optString(key);
    }

    /** Redraws when the next prayer or reminder passes, or the day ends. Does not wake the phone. */
    private static void scheduleNext(Context context, JSONObject data, long now, boolean clock) {
        if (data == null) return;
        Calendar midnight = Calendar.getInstance();
        midnight.setTimeInMillis(now);
        midnight.add(Calendar.DAY_OF_YEAR, 1);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 0);
        midnight.set(Calendar.MILLISECOND, 0);
        long next = midnight.getTimeInMillis();
        JSONArray days = data.optJSONArray("days");
        for (int d = 0; days != null && d < days.length(); d++) next = soonest(days.optJSONObject(d).optJSONArray("prayers"), "at", now, next);
        next = soonest(data.optJSONArray("reminders"), "at", now, next);
        if (clock) {
            for (int d = 0; days != null && d < days.length(); d++) {
                next = soonest(days.optJSONObject(d).optJSONArray("arcs"), "to", now, next);
                JSONArray forbidden = days.optJSONObject(d).optJSONArray("forbidden");
                next = soonest(forbidden, "to", now, soonest(forbidden, "from", now, next));
            }
        }
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms();
        long at = next + 500;
        // Other alarms can be late by up to 3/4 of the wait, unless it is under 10 seconds. An earlier
        // redraw, which plans the next one, keeps a countdown from running past zero.
        if (!exact && at - now >= 10000) at = now + (at - now) * 4 / 7;
        if (clock) at = Math.min(at, now + HAND_STEP); // The clock's hand moves.
        if (exact) alarms.setExact(AlarmManager.RTC, at, updateIntent(context));
        else alarms.set(AlarmManager.RTC, at, updateIntent(context));
    }

    private static long soonest(JSONArray list, String key, long now, long limit) {
        long result = limit;
        for (int i = 0; list != null && i < list.length(); i++) {
            long at = list.optJSONObject(i).optLong(key);
            if (at > now && at < result) result = at;
        }
        return result;
    }

    private static PendingIntent updateIntent(Context context) {
        Intent intent = new Intent(context, LifeWidget.class).setAction(REFRESH);
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
