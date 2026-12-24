package com.lab.tasks;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;

/** خدمة المنبّه الإلزامي: صوت متكرر واهتزاز حتى يضغط المستخدم تأكيد. */
public class AlarmService extends Service {
  static final int NOTIF = 4242;
  static final String CH = "urgent_alarm";
  private MediaPlayer mp;
  private Vibrator vib;
  private PowerManager.WakeLock wl;

  @Override
  public IBinder onBind(Intent i) {
    return null;
  }

  @Override
  public int onStartCommand(Intent i, int flags, int startId) {
    if (i == null) {
      stopSelf();
      return START_NOT_STICKY;
    }
    int id = i.getIntExtra("id", 0);
    String title = i.getStringExtra("title");
    String body = i.getStringExtra("body");
    String tid = i.getStringExtra("tid");
    if (title == null) title = "UGENE To Do";
    if (body == null) body = "";

    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel(CH, "المنبّه الإلزامي", NotificationManager.IMPORTANCE_HIGH);
      ch.setSound(null, null);
      ch.enableVibration(false);
      ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
      nm.createNotificationChannel(ch);
    }
    Intent ai = new Intent(this, AlarmActivity.class);
    ai.putExtra("id", id);
    ai.putExtra("title", title);
    ai.putExtra("body", body);
    ai.putExtra("tid", tid);
    ai.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent pa = PendingIntent.getActivity(this, id, ai, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    PendingIntent ack = action(AlarmReceiver.ACK, id, title, body, tid, 1);
    PendingIntent snz = action(AlarmReceiver.SNOOZE, id, title, body, tid, 2);

    Notification n = new NotificationCompat.Builder(this, CH)
        .setSmallIcon(R.drawable.ic_stat_ugene)
        .setContentTitle(title)
        .setContentText(body)
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setAutoCancel(false)
        .setContentIntent(pa)
        .setFullScreenIntent(pa, true)
        .addAction(0, "تأكيد", ack)
        .addAction(0, "غفوة 5 دقائق", snz)
        .build();
    try {
      if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
      else startForeground(NOTIF, n);
    } catch (Exception e) {
      nm.notify(NOTIF, n);
    }

    // أعد الرنين تلقائياً بعد 3 دقائق إن لم يُؤكَّد (حتى 15 مرة)
    int cnt = Snap.sp(this).getInt("ring_" + id, 0) + 1;
    Snap.sp(this).edit().putInt("ring_" + id, cnt).apply();
    if (cnt < 15) Snap.scheduleOne(this, id, System.currentTimeMillis() + 3 * 60 * 1000L, title, body, tid);
    else Snap.sp(this).edit().remove("ring_" + id).apply();

    ring();
    return START_NOT_STICKY;
  }

  private PendingIntent action(String act, int id, String title, String body, String tid, int rc) {
    Intent a = new Intent(this, AlarmReceiver.class);
    a.setAction(act);
    a.putExtra("id", id);
    a.putExtra("title", title);
    a.putExtra("body", body);
    a.putExtra("tid", tid);
    return PendingIntent.getBroadcast(this, id * 4 + rc, a, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  private void ring() {
    stopRing();
    try {
      PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
      wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ugene:alarm");
      wl.acquire(4 * 60 * 1000L);
    } catch (Exception e) {
      // تجاهل
    }
    try {
      Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
      if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
      mp = new MediaPlayer();
      mp.setDataSource(this, u);
      mp.setAudioAttributes(new AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build());
      mp.setLooping(true);
      mp.prepare();
      mp.start();
    } catch (Exception e) {
      mp = null;
    }
    try {
      vib = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
      long[] pat = new long[] {0, 800, 600};
      if (Build.VERSION.SDK_INT >= 26) vib.vibrate(VibrationEffect.createWaveform(pat, 0));
      else vib.vibrate(pat, 0);
    } catch (Exception e) {
      // تجاهل
    }
  }

  private void stopRing() {
    try {
      if (mp != null) {
        mp.stop();
        mp.release();
      }
    } catch (Exception e) {
      // تجاهل
    }
    mp = null;
    try {
      if (vib != null) vib.cancel();
    } catch (Exception e) {
      // تجاهل
    }
    try {
      if (wl != null && wl.isHeld()) wl.release();
    } catch (Exception e) {
      // تجاهل
    }
  }

  @Override
  public void onDestroy() {
    stopRing();
    super.onDestroy();
  }
}
