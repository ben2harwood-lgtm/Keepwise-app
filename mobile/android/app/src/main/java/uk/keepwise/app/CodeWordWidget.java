package uk.keepwise.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** A5: the family code word card. Never shows a word (the app keeps none); a tap opens the lock page (A3). */
public class CodeWordWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, Widgets.label(context, R.string.widget_code_word, R.drawable.widget_lock,
            WidgetData.CODE_WORD, 3));
    }
}
