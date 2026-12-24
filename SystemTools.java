package com.lab.tasks;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Build;
import android.os.CancellationSignal;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "SystemTools",
    permissions = {
      @Permission(alias = "location", strings = {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION})
    })
public class SystemTools extends Plugin {

  private WebView printView;
  private PluginCall nfcCall;

  // ======================= إعدادات النظام (موجودة سابقاً) =======================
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
      } else if (kind.equals("exact") && Build.VERSION.SDK_INT >= 31) {
        i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + pkg));
      } else if (kind.equals("fullscreen") && Build.VERSION.SDK_INT >= 34) {
        i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + pkg));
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

  /** يحفظ تقرير PDF ويفتح محادثة واتساب للرقم المحدد ليضغط المستخدم إرسال. */
  @PluginMethod
  public void sharePdf(PluginCall call) {
    try {
      byte[] data = Base64.decode(call.getString("b64", ""), Base64.DEFAULT);
      File f = new File(getContext().getCacheDir(), call.getString("name", "report.pdf").replace("/", "_"));
      FileOutputStream o = new FileOutputStream(f);
      o.write(data);
      o.close();
      Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
      String phone = call.getString("phone", "").replaceAll("[^0-9]", "");
      for (String pkg : new String[] {"com.whatsapp", "com.whatsapp.w4b"}) {
        try {
          Intent s = new Intent(Intent.ACTION_SEND);
          s.setType("application/pdf");
          s.putExtra(Intent.EXTRA_STREAM, u);
          s.putExtra("jid", phone + "@s.whatsapp.net");
          s.setPackage(pkg);
          s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
          getContext().startActivity(s);
          call.resolve();
          return;
        } catch (android.content.ActivityNotFoundException e) {
          // جرّب نسخة واتساب التالية
        }
      }
      send(f, "application/pdf");
      call.resolve();
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  // ======================= اللقطة والمنبّه الإلزامي =======================
  @PluginMethod
  public void setSnapshot(PluginCall call) {
    Snap.setSnapshot(getContext(), call.getString("json", "{}"));
    call.resolve();
  }

  @PluginMethod
  public void setAlarms(PluginCall call) {
    JSArray l = call.getArray("list");
    Snap.setAlarms(getContext(), l == null ? new JSArray() : l);
    call.resolve();
  }

  @PluginMethod
  public void getAcks(PluginCall call) {
    JSObject r = new JSObject();
    try {
      String s = Snap.sp(getContext()).getString("acks", "[]");
      Snap.sp(getContext()).edit().putString("acks", "[]").apply();
      r.put("list", new JSArray(s));
    } catch (Exception e) {
      r.put("list", new JSArray());
    }
    call.resolve(r);
  }

  @PluginMethod
  public void alarmStatus(PluginCall call) {
    Context c = getContext();
    boolean exact = true;
    boolean fs = true;
    if (Build.VERSION.SDK_INT >= 31) {
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      exact = am.canScheduleExactAlarms();
    }
    if (Build.VERSION.SDK_INT >= 34) {
      NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
      fs = nm.canUseFullScreenIntent();
    }
    JSObject r = new JSObject();
    r.put("exact", exact);
    r.put("fullScreen", fs);
    r.put("notif", NotificationManagerCompat.from(c).areNotificationsEnabled());
    call.resolve(r);
  }

  @PluginMethod
  public void testAlarm(PluginCall call) {
    Snap.scheduleOne(getContext(), 7777, System.currentTimeMillis() + 8000L, "★ اختبار المنبّه", "اضغط تأكيد لإيقاف الرنين", "");
    call.resolve();
  }

  // ======================= البصمة =======================
  @PluginMethod
  public void biometricAvailable(PluginCall call) {
    boolean ok = false;
    try {
      if (Build.VERSION.SDK_INT >= 29) {
        android.hardware.biometrics.BiometricManager bm = getContext().getSystemService(android.hardware.biometrics.BiometricManager.class);
        ok = bm != null && bm.canAuthenticate() == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
      } else if (Build.VERSION.SDK_INT >= 28) {
        PackageManager pm = getContext().getPackageManager();
        ok = pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
      }
    } catch (Exception e) {
      ok = false;
    }
    JSObject r = new JSObject();
    r.put("ok", ok);
    call.resolve(r);
  }

  @PluginMethod
  public void biometric(final PluginCall call) {
    if (Build.VERSION.SDK_INT < 28) {
      call.reject("unsupported");
      return;
    }
    final Activity a = getActivity();
    final boolean[] done = new boolean[] {false};
    a.runOnUiThread(new Runnable() {
      @Override
      public void run() {
        try {
          android.hardware.biometrics.BiometricPrompt bp = new android.hardware.biometrics.BiometricPrompt.Builder(a)
              .setTitle(call.getString("title", "UGENE To Do"))
              .setNegativeButton(call.getString("cancel", "استخدم الرمز"), a.getMainExecutor(), new android.content.DialogInterface.OnClickListener() {
                @Override
                public void onClick(android.content.DialogInterface d, int w) {
                  if (!done[0]) {
                    done[0] = true;
                    call.reject("cancel");
                  }
                }
              })
              .build();
          bp.authenticate(new CancellationSignal(), a.getMainExecutor(), new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult r) {
              if (!done[0]) {
                done[0] = true;
                call.resolve();
              }
            }

            @Override
            public void onAuthenticationError(int code, CharSequence msg) {
              if (!done[0]) {
                done[0] = true;
                call.reject(String.valueOf(msg));
              }
            }
          });
        } catch (Exception e) {
          if (!done[0]) {
            done[0] = true;
            call.reject(String.valueOf(e.getMessage()));
          }
        }
      }
    });
  }

  // ======================= الموقع والسياج الجغرافي =======================
  private boolean bgGranted() {
    if (Build.VERSION.SDK_INT < 29) return true;
    return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
  }

  private void locResult(PluginCall call) {
    JSObject r = new JSObject();
    r.put("granted", getPermissionState("location") == PermissionState.GRANTED);
    r.put("bg", bgGranted());
    call.resolve(r);
  }

  @PluginMethod
  public void requestLocation(PluginCall call) {
    if (getPermissionState("location") == PermissionState.GRANTED) locResult(call);
    else requestPermissionForAlias("location", call, "locCb");
  }

  @PermissionCallback
  private void locCb(PluginCall call) {
    locResult(call);
  }

  @PluginMethod
  public void getLocation(final PluginCall call) {
    if (getPermissionState("location") != PermissionState.GRANTED) {
      call.reject("perm");
      return;
    }
    try {
      LocationServices.getFusedLocationProviderClient(getContext())
          .getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null)
          .addOnSuccessListener(loc -> {
            if (loc == null) {
              call.reject("nofix");
              return;
            }
            JSObject r = new JSObject();
            r.put("lat", loc.getLatitude());
            r.put("lng", loc.getLongitude());
            r.put("acc", (double) loc.getAccuracy());
            call.resolve(r);
          })
          .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage())));
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void setGeofence(PluginCall call) {
    try {
      JSONObject g = new JSONObject();
      g.put("on", call.getBoolean("on", false));
      g.put("lat", call.getDouble("lat", 0.0));
      g.put("lng", call.getDouble("lng", 0.0));
      g.put("r", call.getDouble("r", 200.0));
      g.put("enter", call.getBoolean("enter", true));
      g.put("exit", call.getBoolean("exit", true));
      Snap.sp(getContext()).edit().putString("geo", g.toString()).apply();
      Snap.geoRegister(getContext());
      call.resolve();
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  // ======================= مسح QR =======================
  @PluginMethod
  public void scanCode(final PluginCall call) {
    getActivity().runOnUiThread(new Runnable() {
      @Override
      public void run() {
        try {
          GmsBarcodeScannerOptions o = new GmsBarcodeScannerOptions.Builder()
              .setBarcodeFormats(Barcode.FORMAT_QR_CODE, Barcode.FORMAT_CODE_128, Barcode.FORMAT_CODE_39, Barcode.FORMAT_EAN_13)
              .build();
          GmsBarcodeScanning.getClient(getActivity(), o)
              .startScan()
              .addOnSuccessListener(b -> {
                JSObject r = new JSObject();
                r.put("text", b.getRawValue() == null ? "" : b.getRawValue());
                call.resolve(r);
              })
              .addOnCanceledListener(() -> call.reject("cancel"))
              .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage())));
        } catch (Exception e) {
          call.reject(String.valueOf(e.getMessage()));
        }
      }
    });
  }

  // ======================= الملفات المشاركة والروابط =======================
  @PluginMethod
  public void getShared(PluginCall call) {
    JSObject r = new JSObject();
    try {
      String s = Snap.sp(getContext()).getString("shared", "[]");
      Snap.sp(getContext()).edit().putString("shared", "[]").apply();
      r.put("list", new JSArray(s));
    } catch (Exception e) {
      r.put("list", new JSArray());
    }
    call.resolve(r);
  }

  @PluginMethod
  public void getLaunch(PluginCall call) {
    String u = Snap.sp(getContext()).getString("launch", "");
    if (u.length() > 0) Snap.sp(getContext()).edit().remove("launch").apply();
    JSObject r = new JSObject();
    r.put("url", u);
    call.resolve(r);
  }

  /** يعيد الملف فقط إذا كان داخل مجلد ملفات التطبيق. */
  private File inFiles(String path) {
    try {
      File f = new File(path);
      String root = getContext().getFilesDir().getCanonicalPath();
      return f.getCanonicalPath().startsWith(root) ? f : null;
    } catch (Exception e) {
      return null;
    }
  }

  @PluginMethod
  public void moveFile(PluginCall call) {
    try {
      File src = inFiles(call.getString("from", ""));
      String to = call.getString("to", "");
      if (src == null || !src.exists() || to.length() == 0 || to.contains("..")) {
        call.reject("bad path");
        return;
      }
      File dst = new File(getContext().getFilesDir(), to);
      dst.getParentFile().mkdirs();
      int n = 1;
      String base = dst.getName();
      while (dst.exists()) {
        int dot = base.lastIndexOf('.');
        String nn = dot > 0 ? base.substring(0, dot) + "_" + n + base.substring(dot) : base + "_" + n;
        dst = new File(dst.getParentFile(), nn);
        n++;
      }
      if (!src.renameTo(dst)) {
        FileInputStream in = new FileInputStream(src);
        FileOutputStream out = new FileOutputStream(dst);
        byte[] buf = new byte[65536];
        int r;
        while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
        in.close();
        out.close();
        src.delete();
      }
      JSObject o = new JSObject();
      o.put("path", dst.getAbsolutePath());
      call.resolve(o);
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void deleteFile(PluginCall call) {
    File f = inFiles(call.getString("path", ""));
    if (f != null && f.exists()) f.delete();
    call.resolve();
  }

  @PluginMethod
  public void openFile(PluginCall call) {
    try {
      File f = inFiles(call.getString("path", ""));
      if (f == null || !f.exists()) {
        call.reject("nofile");
        return;
      }
      String mime = call.getString("mime", "*/*");
      Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
      Intent i = new Intent(Intent.ACTION_VIEW);
      i.setDataAndType(u, mime);
      i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(i);
      call.resolve();
    } catch (Exception e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  /** صورة مصغّرة JPEG بصيغة base64 (للمعاينة وللذكاء الاصطناعي). */
  @PluginMethod
  public void imageB64(PluginCall call) {
    try {
      File f = inFiles(call.getString("path", ""));
      if (f == null || !f.exists()) {
        call.reject("nofile");
        return;
      }
      int max = call.getInt("max", 1600);
      BitmapFactory.Options o = new BitmapFactory.Options();
      o.inJustDecodeBounds = true;
      BitmapFactory.decodeFile(f.getAbsolutePath(), o);
      int s = 1;
      while (Math.max(o.outWidth, o.outHeight) / (s * 2) >= max) s *= 2;
      BitmapFactory.Options o2 = new BitmapFactory.Options();
      o2.inSampleSize = s;
      Bitmap b = BitmapFactory.decodeFile(f.getAbsolutePath(), o2);
      if (b == null) {
        call.reject("notimage");
        return;
      }
      int rot = 0;
      try {
        int ori = new ExifInterface(f.getAbsolutePath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
        if (ori == 6) rot = 90;
        else if (ori == 3) rot = 180;
        else if (ori == 8) rot = 270;
      } catch (Exception e) {
        rot = 0;
      }
      float sc = Math.min(1f, (float) max / Math.max(b.getWidth(), b.getHeight()));
      Matrix m = new Matrix();
      m.postScale(sc, sc);
      if (rot != 0) m.postRotate(rot);
      Bitmap b2 = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
      ByteArrayOutputStream bo = new ByteArrayOutputStream();
      b2.compress(Bitmap.CompressFormat.JPEG, 82, bo);
      JSObject r = new JSObject();
      r.put("b64", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
      call.resolve(r);
    } catch (Throwable e) {
      call.reject(String.valueOf(e.getMessage()));
    }
  }

  /** رفع ملف إلى سيرفر المختبر (POST خام) دون تحميله في الذاكرة. */
  @PluginMethod
  public void uploadFile(final PluginCall call) {
    final String url = call.getString("url");
    final String path = call.getString("path");
    final JSObject hd = call.getObject("headers");
    if (url == null || path == null) {
      call.reject("bad args");
      return;
    }
    new Thread(new Runnable() {
      @Override
      public void run() {
        HttpURLConnection cn = null;
        try {
          File f = inFiles(path);
          if (f == null || !f.exists()) {
            call.reject("nofile");
            return;
          }
          cn = (HttpURLConnection) new URL(url).openConnection();
          cn.setRequestMethod("POST");
          cn.setDoOutput(true);
          cn.setConnectTimeout(20000);
          cn.setReadTimeout(600000);
          cn.setFixedLengthStreamingMode(f.length());
          cn.setRequestProperty("Content-Type", "application/octet-stream");
          if (hd != null) {
            Iterator<String> it = hd.keys();
            while (it.hasNext()) {
              String k = it.next();
              cn.setRequestProperty(k, hd.getString(k));
            }
          }
          InputStream in = new FileInputStream(f);
          OutputStream out = cn.getOutputStream();
          byte[] buf = new byte[65536];
          int n;
          while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
          in.close();
          out.close();
          int code = cn.getResponseCode();
          InputStream is = code >= 400 ? cn.getErrorStream() : cn.getInputStream();
          String body = "";
          if (is != null) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            int r;
            while ((r = is.read(buf)) > 0 && bo.size() < 4000) bo.write(buf, 0, r);
            is.close();
            body = bo.toString("UTF-8");
          }
          JSObject o = new JSObject();
          o.put("code", code);
          o.put("body", body);
          call.resolve(o);
        } catch (Exception e) {
          call.reject(String.valueOf(e.getMessage()));
        } finally {
          if (cn != null) cn.disconnect();
        }
      }
    }).start();
  }

  // ======================= شرائح NFC =======================
  @PluginMethod
  public void writeNfc(final PluginCall call) {
    final String text = call.getString("text", "");
    final NfcAdapter na = NfcAdapter.getDefaultAdapter(getContext());
    if (na == null || !na.isEnabled()) {
      call.reject("nfc_off");
      return;
    }
    nfcCall = call;
    getActivity().runOnUiThread(new Runnable() {
      @Override
      public void run() {
        try {
          na.enableReaderMode(getActivity(), new NfcAdapter.ReaderCallback() {
            @Override
            public void onTagDiscovered(android.nfc.Tag tag) {
              try {
                NdefMessage msg = new NdefMessage(new NdefRecord[] {NdefRecord.createUri(text)});
                Ndef nd = Ndef.get(tag);
                if (nd != null) {
                  nd.connect();
                  if (!nd.isWritable()) throw new Exception("readonly");
                  if (nd.getMaxSize() < msg.toByteArray().length) throw new Exception("toosmall");
                  nd.writeNdefMessage(msg);
                  nd.close();
                } else {
                  NdefFormatable nf = NdefFormatable.get(tag);
                  if (nf == null) throw new Exception("unsupported_tag");
                  nf.connect();
                  nf.format(msg);
                  nf.close();
                }
                stopNfc();
                if (nfcCall != null) {
                  nfcCall.resolve();
                  nfcCall = null;
                }
              } catch (Exception e) {
                // استمر بانتظار شريحة أخرى مع إبلاغ الواجهة عند الفشل النهائي
                stopNfc();
                if (nfcCall != null) {
                  nfcCall.reject(String.valueOf(e.getMessage()));
                  nfcCall = null;
                }
              }
            }
          }, NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V | NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS, null);
        } catch (Exception e) {
          call.reject(String.valueOf(e.getMessage()));
        }
      }
    });
  }

  private void stopNfc() {
    try {
      final NfcAdapter na = NfcAdapter.getDefaultAdapter(getContext());
      if (na != null) {
        getActivity().runOnUiThread(new Runnable() {
          @Override
          public void run() {
            try {
              na.disableReaderMode(getActivity());
            } catch (Exception e) {
              // تجاهل
            }
          }
        });
      }
    } catch (Exception e) {
      // تجاهل
    }
  }

  @PluginMethod
  public void cancelNfc(PluginCall call) {
    stopNfc();
    if (nfcCall != null) {
      nfcCall.reject("cancel");
      nfcCall = null;
    }
    call.resolve();
  }

  // ======================= طباعة (ملصقات) =======================
  @PluginMethod
  public void printHtml(final PluginCall call) {
    final String html = call.getString("html", "");
    final String name = call.getString("name", "UGENE-labels");
    getActivity().runOnUiThread(new Runnable() {
      @Override
      public void run() {
        try {
          printView = new WebView(getActivity());
          printView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String u) {
              try {
                PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter ad = v.createPrintDocumentAdapter(name);
                pm.print(name, ad, new PrintAttributes.Builder().build());
                call.resolve();
              } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
              }
            }
          });
          printView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
        } catch (Exception e) {
          call.reject(String.valueOf(e.getMessage()));
        }
      }
    });
  }
}
