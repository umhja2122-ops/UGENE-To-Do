package com.lab.tasks;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Resources;
import android.widget.RemoteViews;

public class TasksWidget extends AppWidgetProvider {
  @Override
  public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    for (int id : ids) update(c, m, id);
  }

  static void update(Context c, AppWidgetManager m, int id) {
    try {
      String pkg = c.getPackageName();
      Resources r = c.getResources();
      int lay = r.getIdentifier("widget_tasks", "layout", pkg);
      int t = r.getIdentifier("wt_title", "id", pkg);
      int b = r.getIdentifier("wt_body", "id", pkg);
      int root = r.getIdentifier("wt_root", "id", pkg);
      if (lay == 0) return;
      RemoteViews v = new RemoteViews(pkg, lay);
      SharedPreferences p = LabNative.sp(c);
      v.setTextViewText(t, p.getString("w_title", "UGENE To Do"));
      v.setTextViewText(b, p.getString("w_lines", "افتح التطبيق لتحديث المهام"));
      Intent li = c.getPackageManager().getLaunchIntentForPackage(pkg);
      if (li != null) v.setOnClickPendingIntent(root, PendingIntent.getActivity(c, 0, li, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
      m.updateAppWidget(id, v);
    } catch (Exception e) {
    }
  }

  static void refresh(Context c) {
    try {
      AppWidgetManager m = AppWidgetManager.getInstance(c);
      int[] ids = m.getAppWidgetIds(new ComponentName(c, TasksWidget.class));
      for (int id : ids) update(c, m, id);
    } catch (Exception e) {
    }
  }
}
