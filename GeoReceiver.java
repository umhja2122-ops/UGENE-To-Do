package com.lab.tasks;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import com.google.android.gms.location.Geofence;
import com.google.android.gms.location.GeofencingEvent;
import java.util.List;
import org.json.JSONObject;

/** وصول المختبر: مهام اليوم. مغادرته: النتائج غير المرفوعة. */
public class GeoReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context c, Intent i) {
    try {
      GeofencingEvent ev = GeofencingEvent.fromIntent(i);
      if (ev == null || ev.hasError()) return;
      JSONObject g = new JSONObject(Snap.sp(c).getString("geo", "{}"));
      int t = ev.getGeofenceTransition();
      if (t == Geofence.GEOFENCE_TRANSITION_ENTER && g.optBoolean("enter", true)) {
        int[] n = new int[2];
        List<String> lines = Snap.todayLines(c, n);
        StringBuilder sb = new StringBuilder();
        if (n[0] + n[1] == 0) {
          sb.append("لا مهام مستحقة اليوم.");
        } else {
          sb.append(n[1]).append(" مهام اليوم");
          if (n[0] > 0) sb.append(" و").append(n[0]).append(" متأخرة");
          sb.append(":\n");
          int k = 0;
          for (String s : lines) {
            if (k++ >= 5) break;
            sb.append(s).append("\n");
          }
        }
        Snap.post(c, "geo", "تذكير حسب المكان", 5001, "وصلت المختبر", sb.toString().trim());
      } else if (t == Geofence.GEOFENCE_TRANSITION_EXIT && g.optBoolean("exit", true)) {
        int up = Snap.unuploaded(c);
        if (up > 0) {
          Snap.post(c, "geo", "تذكير حسب المكان", 5002, "قبل أن تبتعد", "لديك " + up + " نتائج لم تُرفع إلى سيرفر المختبر.");
        }
      }
    } catch (Exception e) {
      // تجاهل
    }
  }
}
