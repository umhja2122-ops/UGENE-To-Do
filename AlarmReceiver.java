package com.lab.tasks;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** يستقبل: رنين المنبّه، التأكيد، الغفوة. */
public class AlarmReceiver extends BroadcastReceiver {
  static final String ACK = "com.lab.tasks.ALARM_ACK";
  static final String SNOOZE = "com.lab.tasks.ALARM_SNOOZE";

  @Override
  public void onReceive(Context c, Intent i) {
    String act = i.getAction();
    if (act == null) return;
    int id = i.getIntExtra("id", 0);
    String tid = i.getStringExtra("tid");
    String title = i.getStringExtra("title");
    String body = i.getStringExtra("body");
    if (Snap.ACT_ALARM.equals(act)) {
      Intent s = new Intent(c, AlarmService.class);
      s.putExtra("id", id);
      s.putExtra("title", title);
      s.putExtra("body", body);
      s.putExtra("tid", tid);
      try {
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(s);
        else c.startService(s);
      } catch (Exception e) {
        Snap.post(c, "urgent_fallback", "تنبيه عاجل", id, title == null ? "UGENE To Do" : title, body == null ? "" : body);
      }
      return;
    }
    // تأكيد أو غفوة: أوقف الرنين وألغِ إعادة الرنين التلقائية
    Snap.cancelOne(c, id);
    Snap.sp(c).edit().remove("ring_" + id).apply();
    c.stopService(new Intent(c, AlarmService.class));
    try {
      NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
      nm.cancel(AlarmService.NOTIF);
    } catch (Exception e) {
      // تجاهل
    }
    if (AlarmActivity.cur != null) AlarmActivity.cur.finish();
    if (ACK.equals(act)) {
      Snap.addAck(c, tid == null ? "" : tid);
    } else if (SNOOZE.equals(act)) {
      Snap.scheduleOne(c, id, System.currentTimeMillis() + 5 * 60 * 1000L, title, body, tid);
    }
  }
}
