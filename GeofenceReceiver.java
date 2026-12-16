package com.lab.tasks;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.google.android.gms.location.Geofence;
import com.google.android.gms.location.GeofencingEvent;
import com.google.android.gms.location.GeofencingRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.tasks.Task;

public class GeofenceReceiver extends BroadcastReceiver {
  static PendingIntent pi(Context c) {
    Intent i = new Intent(c, GeofenceReceiver.class).setAction("com.lab.tasks.GEO");
    return PendingIntent.getBroadcast(c, 7001, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
  }

  @SuppressWarnings("MissingPermission")
  static Task<Void> register(Context c, double lat, double lng, float r) {
    Geofence g = new Geofence.Builder().setRequestId("lab").setCircularRegion(lat, lng, r).setExpirationDuration(Geofence.NEVER_EXPIRE)
        .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER | Geofence.GEOFENCE_TRANSITION_EXIT).build();
    GeofencingRequest req = new GeofencingRequest.Builder().setInitialTrigger(0).addGeofence(g).build();
    return LocationServices.getGeofencingClient(c).addGeofences(req, pi(c));
  }

  static void clear(Context c) {
    LocationServices.getGeofencingClient(c).removeGeofences(pi(c));
  }

  @Override
  public void onReceive(Context c, Intent i) {
    try {
      GeofencingEvent e = GeofencingEvent.fromIntent(i);
      if (e == null || e.hasError()) return;
      int t = e.getGeofenceTransition();
      String text = LabNative.sp(c).getString(t == Geofence.GEOFENCE_TRANSITION_ENTER ? "geo_enter" : "geo_exit", "");
      if (text.isEmpty() || (t != Geofence.GEOFENCE_TRANSITION_ENTER && t != Geofence.GEOFENCE_TRANSITION_EXIT)) return;
      NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
      if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("ugene_geo", "تذكير حسب المكان", NotificationManager.IMPORTANCE_HIGH));
      Intent launch = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
      PendingIntent open = PendingIntent.getActivity(c, 7002, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
      Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, "ugene_geo") : new Notification.Builder(c);
      b.setSmallIcon(android.R.drawable.ic_dialog_map).setContentTitle(t == Geofence.GEOFENCE_TRANSITION_ENTER ? "وصلت إلى المختبر" : "غادرت المختبر")
          .setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setContentIntent(open);
      nm.notify(t == Geofence.GEOFENCE_TRANSITION_ENTER ? 7011 : 7012, b.build());
    } catch (Exception ex) {
    }
  }
}
