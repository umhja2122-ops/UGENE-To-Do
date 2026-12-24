package com.lab.tasks;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import androidx.core.app.NotificationCompat;
import com.google.android.gms.location.Geofence;
import com.google.android.gms.location.GeofencingClient;
import com.google.android.gms.location.GeofencingRequest;
import com.google.android.gms.location.LocationServices;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** مخزن مشترك: لقطة المهام للويدجت والموقع، المنبهات، الملفات المشاركة، الإشعارات. */
public class Snap {
  static final String ACT_ALARM = "com.lab.tasks.ALARM";

  static SharedPreferences sp(Context c) {
    return c.getSharedPreferences("ugene_native", Context.MODE_PRIVATE);
  }

  static String today() {
    return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
  }

  // ---------- لقطة المهام ----------
  static void setSnapshot(Context c, String json) {
    sp(c).edit().putString("snap", json).apply();
    TodayWidget.refresh(c);
  }

  static int unuploaded(Context c) {
    try {
      return new JSONObject(sp(c).getString("snap", "{}")).optInt("up", 0);
    } catch (Exception e) {
      return 0;
    }
  }

  /** counts[0] = متأخرة، counts[1] = اليوم. تعيد أسطراً جاهزة للعرض. */
  static List<String> todayLines(Context c, int[] counts) {
    List<String> out = new ArrayList<String>();
    counts[0] = 0;
    counts[1] = 0;
    try {
      JSONArray a = new JSONObject(sp(c).getString("snap", "{}")).optJSONArray("tasks");
      if (a == null) return out;
      String t = today();
      for (int i = 0; i < a.length(); i++) {
        JSONObject o = a.getJSONObject(i);
        String d = o.optString("d", "");
        if (d.length() == 0 || d.compareTo(t) > 0) continue;
        boolean late = d.compareTo(t) < 0;
        if (late) counts[0]++;
        else counts[1]++;
        String line = (late ? "⚠ " : "") + (o.optInt("p", 0) == 1 ? "★ " : "")
            + (o.optString("tm", "").length() > 0 && !late ? o.optString("tm") + " " : "")
            + o.optString("r", "") + ": " + o.optString("t", "");
        out.add(line);
      }
    } catch (Exception e) {
      // تجاهل
    }
    return out;
  }

  // ---------- المنبهات ----------
  static PendingIntent alarmPI(Context c, int id, int flags) {
    Intent i = new Intent(c, AlarmReceiver.class);
    i.setAction(ACT_ALARM);
    return PendingIntent.getBroadcast(c, id, i, flags | PendingIntent.FLAG_IMMUTABLE);
  }

  static void cancelOne(Context c, int id) {
    try {
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      PendingIntent p = alarmPI(c, id, PendingIntent.FLAG_NO_CREATE);
      if (p != null) {
        am.cancel(p);
        p.cancel();
      }
    } catch (Exception e) {
      // تجاهل
    }
  }

  static void scheduleOne(Context c, int id, long at, String title, String body, String tid) {
    try {
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      Intent i = new Intent(c, AlarmReceiver.class);
      i.setAction(ACT_ALARM);
      i.putExtra("id", id);
      i.putExtra("title", title);
      i.putExtra("body", body);
      i.putExtra("tid", tid);
      PendingIntent p = PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      PendingIntent show = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      try {
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), p);
      } catch (SecurityException se) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
      }
    } catch (Exception e) {
      // تجاهل
    }
  }

  static void setAlarms(Context c, JSONArray list) {
    try {
      JSONArray old = new JSONArray(sp(c).getString("alarms", "[]"));
      for (int i = 0; i < old.length(); i++) cancelOne(c, old.getJSONObject(i).getInt("id"));
    } catch (Exception e) {
      // تجاهل
    }
    sp(c).edit().putString("alarms", list.toString()).apply();
    scheduleAll(c);
  }

  static void scheduleAll(Context c) {
    try {
      JSONArray a = new JSONArray(sp(c).getString("alarms", "[]"));
      long now = System.currentTimeMillis();
      for (int i = 0; i < a.length(); i++) {
        JSONObject o = a.getJSONObject(i);
        long at = o.getLong("at");
        if (at > now) scheduleOne(c, o.getInt("id"), at, o.optString("title"), o.optString("body"), o.optString("tid"));
      }
    } catch (Exception e) {
      // تجاهل
    }
  }

  static void addAck(Context c, String tid) {
    try {
      JSONArray a = new JSONArray(sp(c).getString("acks", "[]"));
      JSONObject o = new JSONObject();
      o.put("tid", tid);
      o.put("at", System.currentTimeMillis());
      a.put(o);
      sp(c).edit().putString("acks", a.toString()).apply();
    } catch (Exception e) {
      // تجاهل
    }
  }

  // ---------- الإشعارات ----------
  static void post(Context c, String channel, String channelName, int id, String title, String text) {
    try {
      NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
      if (Build.VERSION.SDK_INT >= 26) {
        nm.createNotificationChannel(new NotificationChannel(channel, channelName, NotificationManager.IMPORTANCE_HIGH));
      }
      PendingIntent open = PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      NotificationCompat.Builder b = new NotificationCompat.Builder(c, channel)
          .setSmallIcon(R.drawable.ic_stat_ugene)
          .setContentTitle(title)
          .setContentText(text)
          .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
          .setContentIntent(open)
          .setAutoCancel(true)
          .setPriority(NotificationCompat.PRIORITY_HIGH);
      nm.notify(id, b.build());
    } catch (Exception e) {
      // تجاهل
    }
  }

  // ---------- السياج الجغرافي ----------
  static PendingIntent geoPI(Context c) {
    int f = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= 31) f |= PendingIntent.FLAG_MUTABLE;
    return PendingIntent.getBroadcast(c, 77, new Intent(c, GeoReceiver.class), f);
  }

  static void geoRegister(Context c) {
    try {
      JSONObject g = new JSONObject(sp(c).getString("geo", "{}"));
      GeofencingClient gc = LocationServices.getGeofencingClient(c);
      PendingIntent pi = geoPI(c);
      gc.removeGeofences(pi);
      if (!g.optBoolean("on", false)) return;
      Geofence gf = new Geofence.Builder()
          .setRequestId("lab")
          .setCircularRegion(g.getDouble("lat"), g.getDouble("lng"), (float) g.optDouble("r", 200))
          .setExpirationDuration(Geofence.NEVER_EXPIRE)
          .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER | Geofence.GEOFENCE_TRANSITION_EXIT)
          .build();
      GeofencingRequest req = new GeofencingRequest.Builder().setInitialTrigger(0).addGeofence(gf).build();
      gc.addGeofences(req, pi);
    } catch (Exception e) {
      // الخدمة غير متاحة أو الإذن ناقص
    }
  }

  // ---------- الملفات المشاركة والروابط ----------
  static void handleIntent(Context c, Intent i) {
    if (i == null || i.getBooleanExtra("ugene_h", false)) return;
    String act = i.getAction();
    if (act == null) return;
    i.putExtra("ugene_h", true);
    try {
      if (Intent.ACTION_VIEW.equals(act) || "android.nfc.action.NDEF_DISCOVERED".equals(act)) {
        Uri d = i.getData();
        if (d != null) sp(c).edit().putString("launch", d.toString()).apply();
        return;
      }
      if (!Intent.ACTION_SEND.equals(act) && !Intent.ACTION_SEND_MULTIPLE.equals(act)) return;
      List<Uri> uris = new ArrayList<Uri>();
      if (Intent.ACTION_SEND.equals(act)) {
        Uri u = (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u != null) uris.add(u);
      } else {
        ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
        if (l != null) uris.addAll(l);
      }
      JSONArray out = new JSONArray(sp(c).getString("shared", "[]"));
      String txt = i.getStringExtra(Intent.EXTRA_TEXT);
      if (uris.isEmpty() && txt != null && txt.length() > 0) {
        JSONObject o = new JSONObject();
        o.put("text", txt);
        out.put(o);
      }
      for (Uri u : uris) {
        JSONObject o = copyIn(c, u, i.getType());
        if (o != null) out.put(o);
      }
      sp(c).edit().putString("shared", out.toString()).apply();
    } catch (Exception e) {
      // تجاهل
    }
  }

  static JSONObject copyIn(Context c, Uri u, String type) {
    try {
      ContentResolver cr = c.getContentResolver();
      String mime = cr.getType(u);
      if (mime == null) mime = type == null ? "application/octet-stream" : type;
      String name = null;
      Cursor q = cr.query(u, null, null, null, null);
      if (q != null) {
        try {
          if (q.moveToFirst()) {
            int ix = q.getColumnIndex(OpenableColumns.DISPLAY_NAME);
            if (ix >= 0) name = q.getString(ix);
          }
        } finally {
          q.close();
        }
      }
      if (name == null || name.length() == 0) {
        String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
        name = "file_" + System.currentTimeMillis() + (ext == null ? "" : "." + ext);
      }
      name = name.replaceAll("[\\\\/:*?\"<>|]", "_");
      File dir = new File(c.getFilesDir(), "inbox");
      dir.mkdirs();
      File f = new File(dir, name);
      int n = 1;
      while (f.exists()) {
        int dot = name.lastIndexOf('.');
        String nn = dot > 0 ? name.substring(0, dot) + "_" + n + name.substring(dot) : name + "_" + n;
        f = new File(dir, nn);
        n++;
      }
      long total = 0;
      InputStream in = cr.openInputStream(u);
      if (in == null) return null;
      FileOutputStream out = new FileOutputStream(f);
      try {
        byte[] buf = new byte[65536];
        int r;
        while ((r = in.read(buf)) > 0) {
          out.write(buf, 0, r);
          total += r;
          if (total > 150L * 1024 * 1024) break;
        }
      } finally {
        in.close();
        out.close();
      }
      JSONObject o = new JSONObject();
      o.put("path", f.getAbsolutePath());
      o.put("name", f.getName());
      o.put("mime", mime);
      o.put("size", f.length());
      return o;
    } catch (Exception e) {
      return null;
    }
  }
}
