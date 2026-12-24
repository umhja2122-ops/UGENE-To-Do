package com.lab.tasks;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** بعد إعادة تشغيل الهاتف أو تحديث التطبيق: أعد جدولة المنبهات والسياج الجغرافي. */
public class BootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context c, Intent i) {
    Snap.scheduleAll(c);
    Snap.geoRegister(c);
    TodayWidget.refresh(c);
  }
}
