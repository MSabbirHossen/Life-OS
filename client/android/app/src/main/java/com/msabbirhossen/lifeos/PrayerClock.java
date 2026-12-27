package com.msabbirhossen.lifeos;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The small round clock: the time left for the current prayer (between prayers, or when
 * chosen in the app: until the next one), inside a 24-hour ring
 * (midnight at the top) with an arc for each prayer's time and the forbidden times in red.
 * LifeWidget redraws it.
 */
public class PrayerClock extends AppWidgetProvider {

    private static final double DAY = 86400000.0;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        LifeWidget.refresh(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        LifeWidget.refresh(context);
    }

    @Override
    public void onDisabled(Context context) {
        LifeWidget.refresh(context);
    }

    static RemoteViews draw(Context context, JSONObject data, long now, Bundle options) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.prayer_clock);
        views.setOnClickPendingIntent(R.id.clock, LifeWidget.openApp(context));

        JSONObject today = data == null ? null : LifeWidget.dayOf(data, now);
        JSONArray arcs = today == null ? null : today.optJSONArray("arcs");
        JSONArray forbidden = today == null ? null : today.optJSONArray("forbidden");
        JSONArray prayers = data == null ? null : LifeWidget.nextPrayers(data, now);
        boolean ready = arcs != null && arcs.length() > 0 && prayers != null;
        views.setViewVisibility(R.id.clock_center, ready ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.clock_dial, ready ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.clock_message, ready ? View.GONE : View.VISIBLE);
        if (!ready) {
            String message = data == null
                ? context.getString(R.string.widget_setup)
                : LifeWidget.label(data, data.optString("city").isEmpty() ? "chooseCity" : "open");
            views.setTextViewText(R.id.clock_message, message);
            return views;
        }

        // The size in portrait.
        int width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        int side = width > 0 && height > 0 ? Math.min(width, height) : 150;
        int pixels = Math.min(720, Math.round(side * context.getResources().getDisplayMetrics().density));
        JSONObject next = prayers.optJSONObject(LifeWidget.nextIndex(prayers, now));
        long at = next.optLong("at");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Both, so the clock follows a change of theme at once.
            Icon light = Icon.createWithBitmap(dial(themed(context, Configuration.UI_MODE_NIGHT_NO), pixels, now, at, arcs, forbidden));
            Icon dark = Icon.createWithBitmap(dial(themed(context, Configuration.UI_MODE_NIGHT_YES), pixels, now, at, arcs, forbidden));
            views.setIcon(R.id.clock_dial, "setImageIcon", light, dark);
        } else {
            views.setImageViewBitmap(R.id.clock_dial, dial(context, pixels, now, at, arcs, forbidden));
        }

        LifeWidget.CurrentPrayer current = "next".equals(data.optString("clock")) ? null : LifeWidget.currentPrayer(data, now);
        boolean isNow = current != null;
        long until = isNow ? current.until : at;
        text(views, R.id.clock_heading, LifeWidget.label(data, isNow ? "now" : "next"), side * 0.058f);
        text(views, R.id.clock_name, isNow ? current.name : next.optString("name"), side * 0.095f);
        text(views, R.id.clock_note, isNow ? LifeWidget.label(data, "remaining") : next.optString("time"), side * 0.058f);
        views.setTextViewTextSize(R.id.clock_countdown, TypedValue.COMPLEX_UNIT_DIP, side * 0.13f);
        views.setChronometer(R.id.clock_countdown, SystemClock.elapsedRealtime() + until - now, null, true);
        views.setChronometerCountDown(R.id.clock_countdown, true);
        return views;
    }

    private static Context themed(Context context, int night) {
        Configuration config = new Configuration(context.getResources().getConfiguration());
        config.uiMode = (config.uiMode & ~Configuration.UI_MODE_NIGHT_MASK) | night;
        return context.createConfigurationContext(config);
    }

    private static void text(RemoteViews views, int id, String text, float size) {
        views.setTextViewText(id, text);
        views.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_DIP, size);
    }

    // The same measures as PrayerClock.swift.
    private static Bitmap dial(Context context, int side, long now, long next, JSONArray arcs, JSONArray forbidden) {
        Bitmap bitmap = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float middle = side / 2f, radius = side * 0.415f;
        int accent = context.getColor(R.color.widget_accent);
        int surface = context.getColor(R.color.widget_background);
        int muted = context.getColor(R.color.widget_muted);

        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setColor(surface);
        canvas.drawCircle(middle, middle, middle, fill);

        Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeWidth(side * 0.07f);
        line.setColor(context.getColor(R.color.widget_subtle));
        canvas.drawCircle(middle, middle, radius, line);

        line.setStrokeCap(Paint.Cap.ROUND);
        line.setColor(accent);
        RectF ring = new RectF(middle - radius, middle - radius, middle + radius, middle + radius);
        for (int i = 0; i < arcs.length(); i++) {
            long from = arcs.optJSONObject(i).optLong("from"), to = arcs.optJSONObject(i).optLong("to");
            // Room for the round ends and a gap to the next arc.
            float sweep = Math.max((float) ((to - from) / DAY * 360) - 12, 0.5f);
            // Isha can last past 12 am: then the time belongs to yesterday's arc.
            boolean isNow = from <= now && now < to || from <= now + DAY && now + DAY < to;
            line.setAlpha(isNow ? 255 : from == next ? 128 : 51);
            canvas.drawArc(ring, degrees(from) + 6, sweep, false, line);
        }

        int red = context.getColor(R.color.widget_forbidden);
        boolean isForbidden = false;
        line.setStrokeCap(Paint.Cap.BUTT);
        line.setColor(red);
        for (int i = 0; forbidden != null && i < forbidden.length(); i++) {
            long from = forbidden.optJSONObject(i).optLong("from"), to = forbidden.optJSONObject(i).optLong("to");
            canvas.drawArc(ring, degrees(from), (float) ((to - from) / DAY * 360), false, line);
            isForbidden |= from <= now && now < to;
        }
        line.setStrokeCap(Paint.Cap.ROUND);

        // Midnight at the top, noon at the bottom.
        float top = middle - side * 0.305f, bottom = middle + side * 0.305f, size = side * 0.03f;
        fill.setColor(muted);
        Path moon = new Path(), bite = new Path();
        moon.addCircle(middle, top, size, Path.Direction.CW);
        bite.addCircle(middle + size * 0.6f, top - size * 0.4f, size * 0.85f, Path.Direction.CW);
        moon.op(bite, Path.Op.DIFFERENCE);
        canvas.drawPath(moon, fill);
        canvas.drawCircle(middle, bottom, size * 0.5f, fill);
        line.setColor(muted);
        line.setStrokeWidth(size * 0.24f);
        for (int ray = 0; ray < 8; ray++) {
            double angle = Math.toRadians(ray * 45);
            canvas.drawLine(x(middle, angle, size * 0.82f), y(bottom, angle, size * 0.82f), x(middle, angle, size * 1.05f), y(bottom, angle, size * 1.05f), line);
        }

        double hand = Math.toRadians(degrees(now));
        fill.setColor(surface);
        canvas.drawCircle(x(middle, hand, radius), y(middle, hand, radius), side * 0.052f, fill);
        fill.setColor(isForbidden ? red : accent);
        canvas.drawCircle(x(middle, hand, radius), y(middle, hand, radius), side * 0.034f, fill);
        return bitmap;
    }

    private static float x(float middle, double angle, float radius) {
        return middle + radius * (float) Math.cos(angle);
    }

    private static float y(float middle, double angle, float radius) {
        return middle + radius * (float) Math.sin(angle);
    }

    /** Where a moment is on the ring. */
    private static float degrees(long time) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(time);
        int seconds = c.get(Calendar.HOUR_OF_DAY) * 3600 + c.get(Calendar.MINUTE) * 60 + c.get(Calendar.SECOND);
        return seconds / 86400f * 360 - 90;
    }
}
