package uk.keepwise.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

/** A5: days until the next family check-in reminder, worked out on the phone from the reminder choice. */
public class CheckInWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, Widgets.checkInViews(context));
    }

    /** The clock, date or time zone changed: redraw the count now rather than at the next hourly update. */
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            Widgets.refresh(context);
            return;
        }
        super.onReceive(context, intent);
    }
}
