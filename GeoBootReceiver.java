package com.lab.tasks;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class GeoBootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context c, Intent i) {
    try {
      SharedPreferences p = LabNative.sp(c);
      if (p.getBoolean("geo_on", false)) GeofenceReceiver.register(c, Double.longBitsToDouble(p.getLong("geo_lat", 0)), Double.longBitsToDouble(p.getLong("geo_lng", 0)), p.getFloat("geo_r", 150f));
    } catch (Exception e) {
    }
  }
}
