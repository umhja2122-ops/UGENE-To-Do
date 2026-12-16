package com.lab.tasks;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;

@CapacitorPlugin(name = "SystemTools")
public class SystemTools extends Plugin {

  @PluginMethod
  public void openSettings(PluginCall call) {
    try {
      String kind = call.getString("kind", "app");
      String pkg = getContext().getPackageName();
      Intent i;
      if (kind.equals("channel")) {
        i = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS);
        i.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        i.putExtra(Settings.EXTRA_CHANNEL_ID, call.getString("id", "tasks"));
      } else if (kind.equals("battery")) {
        i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
      } else {
        i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
      }
      i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(i);
      call.resolve();
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  private void send(File f, String mime) throws Exception {
    Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
    Intent s = new Intent(Intent.ACTION_SEND);
    s.setType(mime);
    s.putExtra(Intent.EXTRA_STREAM, u);
    s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    Intent c = Intent.createChooser(s, "Share");
    c.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    getContext().startActivity(c);
  }

  @PluginMethod
  public void shareText(PluginCall call) {
    try {
      File f = new File(getContext().getCacheDir(), call.getString("name", "backup.json"));
      FileOutputStream o = new FileOutputStream(f);
      o.write(call.getString("text", "").getBytes("UTF-8"));
      o.close();
      send(f, call.getString("mime", "application/json"));
      call.resolve();
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void shareApk(PluginCall call) {
    try {
      File src = new File(getContext().getApplicationInfo().sourceDir);
      File f = new File(getContext().getCacheDir(), "UGENE-To-Do.apk");
      FileInputStream in = new FileInputStream(src);
      FileOutputStream out = new FileOutputStream(f);
      byte[] buf = new byte[65536];
      int n;
      while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
      in.close();
      out.close();
      send(f, "application/vnd.android.package-archive");
      call.resolve();
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }
}
