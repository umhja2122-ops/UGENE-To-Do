package com.lab.tasks;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Mandatory alarm for urgent tasks: AlarmClock-grade scheduling + insistent alarm notification. */
public class AlarmReceiver extends BroadcastReceiver {
  static final String FIRE = "com.lab.tasks.ALARM_FIRE";
  static final String DONE = "com.lab.tasks.ALARM_DONE";
  static final String SNOOZE = "com.lab.tasks.ALARM_SNOOZE";
  static final String CH = "ugene_alarm";

  static PendingIntent fire(Context c, JSONObject o, int flags) throws Exception {
    Intent i = new Intent(c, AlarmReceiver.class).setAction(FIRE);
    i.putExtra("id", o.getInt("id"));
    i.putExtra("title", o.optString("title"));
    i.putExtra("body", o.optString("body"));
    i.putExtra("tid", o.optString("tid"));
    return PendingIntent.getBroadcast(c, o.getInt("id"), i, flags | PendingIntent.FLAG_IMMUTABLE);
  }

  static void replaceAll(Context c, JSONArray list) throws Exception {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    SharedPreferences p = LabNative.sp(c);
    JSONArray old = new JSONArray(p.getString("alarms", "[]"));
    for (int k = 0; k < old.length(); k++) {
      PendingIntent pi = fire(c, old.getJSONObject(k), PendingIntent.FLAG_NO_CREATE);
      if (pi != null) {
        am.cancel(pi);
        pi.cancel();
      }
    }
    p.edit().putString("alarms", list.toString()).apply();
    registerAll(c, list);
  }

  static void registerAll(Context c, JSONArray list) throws Exception {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    long now = System.currentTimeMillis();
    Intent launch = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    PendingIntent show = PendingIntent.getActivity(c, 0, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    for (int k = 0; k < list.length(); k++) {
      JSONObject o = list.getJSONObject(k);
      long at = o.getLong("at");
      if (at <= now) continue;
      am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), fire(c, o, PendingIntent.FLAG_UPDATE_CURRENT));
    }
  }

  static void record(Context c, String tid, String act) {
    try {
      SharedPreferences p = LabNative.sp(c);
      JSONArray a = new JSONArray(p.getString("acts", "[]"));
      a.put(new JSONObject().put("tid", tid).put("act", act).put("at", System.currentTimeMillis()));
      p.edit().putString("acts", a.toString()).apply();
    } catch (Exception e) {
    }
  }

  private static PendingIntent act(Context c, String action, Intent src, int sub) {
    Intent i = new Intent(c, AlarmReceiver.class).setAction(action);
    i.putExtra("id", src.getIntExtra("id", 0));
    i.putExtra("title", src.getStringExtra("title"));
    i.putExtra("body", src.getStringExtra("body"));
    i.putExtra("tid", src.getStringExtra("tid"));
    return PendingIntent.getBroadcast(c, src.getIntExtra("id", 0) * 10 + sub, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  @Override
  public void onReceive(Context c, Intent i) {
    try {
      String a = i.getAction();
      int id = i.getIntExtra("id", 0);
      String tid = i.getStringExtra("tid");
      NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
      if (FIRE.equals(a)) {
        show(c, nm, i, id);
      } else if (DONE.equals(a)) {
        nm.cancel(id);
        record(c, tid, "done");
      } else if (SNOOZE.equals(a)) {
        nm.cancel(id);
        record(c, tid, "snooze");
        JSONObject o = new JSONObject();
        o.put("id", id);
        o.put("at", System.currentTimeMillis() + 600000L);
        o.put("title", i.getStringExtra("title"));
        o.put("body", i.getStringExtra("body"));
        o.put("tid", tid);
        SharedPreferences p = LabNative.sp(c);
        JSONArray l = new JSONArray(p.getString("alarms", "[]"));
        JSONArray n = new JSONArray();
        for (int k = 0; k < l.length(); k++) if (l.getJSONObject(k).getInt("id") != id) n.put(l.getJSONObject(k));
        n.put(o);
        p.edit().putString("alarms", n.toString()).apply();
        registerAll(c, new JSONArray().put(o));
      }
    } catch (Exception e) {
    }
  }

  private void show(Context c, NotificationManager nm, Intent i, int id) {
    Uri snd = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
    if (snd == null) snd = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel(CH, "منبّه المهام العاجلة", NotificationManager.IMPORTANCE_HIGH);
      ch.setSound(snd, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
      ch.enableVibration(true);
      ch.setVibrationPattern(new long[] {0, 600, 400, 600});
      ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
      nm.createNotificationChannel(ch);
    }
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
    Intent launch = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    PendingIntent open = PendingIntent.getActivity(c, id, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(i.getStringExtra("title")).setContentText(i.getStringExtra("body"));
    b.setCategory(Notification.CATEGORY_ALARM).setOngoing(true).setAutoCancel(false).setContentIntent(open).setFullScreenIntent(open, true);
    if (Build.VERSION.SDK_INT < 26) {
      b.setPriority(Notification.PRIORITY_MAX).setSound(snd, AudioManager.STREAM_ALARM).setVibrate(new long[] {0, 600, 400, 600});
    } else {
      b.setTimeoutAfter(600000L);
    }
    b.addAction(0, "تم الإنجاز", act(c, DONE, i, 1));
    b.addAction(0, "بعد 10 دقائق", act(c, SNOOZE, i, 2));
    Notification n = b.build();
    n.flags |= Notification.FLAG_INSISTENT;
    nm.notify(id, n);
  }
}
