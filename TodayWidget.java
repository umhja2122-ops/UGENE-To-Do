package com.lab.tasks;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import java.util.List;

/** ويدجت الشاشة الرئيسية: مهام اليوم والمتأخرة. */
public class TodayWidget extends AppWidgetProvider {
  private static final int[] LINES = new int[] {R.id.w1, R.id.w2, R.id.w3, R.id.w4, R.id.w5, R.id.w6};

  @Override
  public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    for (int id : ids) m.updateAppWidget(id, build(c));
  }

  static RemoteViews build(Context c) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
    int[] n = new int[2];
    List<String> lines = Snap.todayLines(c, n);
    String title = "UGENE To Do";
    if (n[0] + n[1] > 0) title += "  ·  " + n[1] + " اليوم" + (n[0] > 0 ? "  ·  " + n[0] + " متأخرة" : "");
    v.setTextViewText(R.id.wtitle, title);
    for (int k = 0; k < LINES.length; k++) {
      if (k < lines.size()) {
        v.setTextViewText(LINES[k], lines.get(k));
        v.setViewVisibility(LINES[k], View.VISIBLE);
      } else if (k == 0) {
        v.setTextViewText(LINES[k], "لا توجد مهام مستحقة اليوم");
        v.setViewVisibility(LINES[k], View.VISIBLE);
      } else {
        v.setViewVisibility(LINES[k], View.GONE);
      }
    }
    PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    v.setOnClickPendingIntent(R.id.wroot, open);
    return v;
  }

  static void refresh(Context c) {
    try {
      AppWidgetManager m = AppWidgetManager.getInstance(c);
      int[] ids = m.getAppWidgetIds(new ComponentName(c, TodayWidget.class));
      if (ids == null) return;
      for (int id : ids) m.updateAppWidget(id, build(c));
    } catch (Exception e) {
      // تجاهل
    }
  }
}
