package com.lab.tasks;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONArray;

public class BootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context c, Intent i) {
    try {
      AlarmReceiver.registerAll(c, new JSONArray(LabNative.sp(c).getString("alarms", "[]")));
      TasksWidget.refresh(c);
    } catch (Exception e) {
    }
  }
}
