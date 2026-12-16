package com.lab.tasks;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Build;
import android.os.CancellationSignal;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executor;
import org.json.JSONArray;
import org.json.JSONObject;

/** Native helpers: alarms, widget, share-to-app, NFC, QR image, biometrics. */
@CapacitorPlugin(name = "LabNative")
public class LabNative extends Plugin {
  static SharedPreferences sp(Context c) {
    return c.getSharedPreferences("ugene_native", Context.MODE_PRIVATE);
  }

  private static void addTo(SharedPreferences p, String key, Object val) throws Exception {
    JSONArray a = new JSONArray(p.getString(key, "[]"));
    a.put(val);
    p.edit().putString(key, a.toString()).apply();
  }

  @Override
  protected void handleOnNewIntent(Intent i) {
    if (i == null || i.getAction() == null) return;
    String a = i.getAction();
    try {
      SharedPreferences p = sp(getContext());
      if (Intent.ACTION_VIEW.equals(a) || "android.nfc.action.NDEF_DISCOVERED".equals(a)) {
        Uri u = i.getData();
        if (u == null || !"ugene".equals(u.getScheme())) return;
        addTo(p, "links", u.toString());
      } else if (Intent.ACTION_SEND.equals(a)) {
        Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        String t = i.getStringExtra(Intent.EXTRA_TEXT);
        if (u != null) addTo(p, "files", copy(u));
        else if (t != null) addTo(p, "texts", t);
      } else if (Intent.ACTION_SEND_MULTIPLE.equals(a)) {
        ArrayList<Uri> us = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
        if (us != null) for (Uri u : us) addTo(p, "files", copy(u));
      } else {
        return;
      }
      i.setAction(null);
      i.setData(null);
      notifyListeners("inbox", new JSObject());
    } catch (Exception e) {
    }
  }

  private JSONObject copy(Uri u) throws Exception {
    ContentResolver cr = getContext().getContentResolver();
    String name = "file";
    Cursor c = cr.query(u, null, null, null, null);
    if (c != null) {
      try {
        if (c.moveToFirst()) {
          int ix = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
          if (ix >= 0 && c.getString(ix) != null) name = c.getString(ix);
        }
      } finally {
        c.close();
      }
    }
    String safe = name.replaceAll("[^\\p{L}\\p{N}._-]", "_");
    File dir = new File(getContext().getFilesDir(), "inbox");
    dir.mkdirs();
    File f = new File(dir, System.currentTimeMillis() + "_" + safe);
    try (InputStream in = cr.openInputStream(u); OutputStream out = new FileOutputStream(f)) {
      byte[] b = new byte[65536];
      int n;
      while ((n = in.read(b)) > 0) out.write(b, 0, n);
    }
    JSONObject o = new JSONObject();
    o.put("name", name);
    o.put("mime", cr.getType(u));
    o.put("size", f.length());
    o.put("path", f.getAbsolutePath());
    return o;
  }

  @PluginMethod
  public void ping(PluginCall c) {
    JSObject r = new JSObject();
    r.put("v", 1);
    r.put("sdk", Build.VERSION.SDK_INT);
    c.resolve(r);
  }

  @PluginMethod
  public void getInbox(PluginCall c) {
    try {
      SharedPreferences p = sp(getContext());
      JSObject r = new JSObject();
      for (String k : new String[] {"links", "files", "texts", "acts"}) r.put(k, new JSArray(p.getString(k, "[]")));
      p.edit().remove("links").remove("files").remove("texts").remove("acts").apply();
      c.resolve(r);
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void setAlarms(PluginCall c) {
    try {
      JSArray a = c.getArray("alarms", new JSArray());
      AlarmReceiver.replaceAll(getContext(), a);
      c.resolve();
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void setWidget(PluginCall c) {
    sp(getContext()).edit().putString("w_title", c.getString("title", "UGENE To Do")).putString("w_lines", c.getString("lines", "")).apply();
    TasksWidget.refresh(getContext());
    c.resolve();
  }

  @PluginMethod
  public void setGeo(PluginCall c) {
    sp(getContext()).edit().putString("geo_enter", c.getString("enter", "")).putString("geo_exit", c.getString("exit", "")).apply();
    c.resolve();
  }

  @PluginMethod
  public void qrPng(PluginCall c) {
    try {
      String t = c.getString("text", "");
      int s = c.getInt("size", 512);
      Map<EncodeHintType, Object> hints = new HashMap<>();
      hints.put(EncodeHintType.MARGIN, 1);
      BitMatrix m = new QRCodeWriter().encode(t, BarcodeFormat.QR_CODE, s, s, hints);
      int w = m.getWidth();
      int h = m.getHeight();
      int[] px = new int[w * h];
      for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) px[y * w + x] = m.get(x, y) ? 0xFF000000 : 0xFFFFFFFF;
      Bitmap b = Bitmap.createBitmap(px, w, h, Bitmap.Config.ARGB_8888);
      ByteArrayOutputStream bo = new ByteArrayOutputStream();
      b.compress(Bitmap.CompressFormat.PNG, 100, bo);
      JSObject r = new JSObject();
      r.put("png", "data:image/png;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
      c.resolve(r);
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  private boolean inside(File f) throws Exception {
    String p = f.getCanonicalPath();
    return p.startsWith(getContext().getFilesDir().getCanonicalPath()) || p.startsWith(getContext().getCacheDir().getCanonicalPath());
  }

  private Uri uriFor(File f) {
    return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
  }

  private void send(File f, String mime) throws Exception {
    Intent s = new Intent(Intent.ACTION_SEND);
    s.setType(mime);
    s.putExtra(Intent.EXTRA_STREAM, uriFor(f));
    s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    Intent ch = Intent.createChooser(s, "Share");
    ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    getContext().startActivity(ch);
  }

  @PluginMethod
  public void shareFileData(PluginCall c) {
    try {
      String name = c.getString("name", "file").replaceAll("[^\\p{L}\\p{N}._-]", "_");
      File f = new File(getContext().getCacheDir(), name);
      try (FileOutputStream o = new FileOutputStream(f)) {
        o.write(Base64.decode(c.getString("b64", ""), Base64.DEFAULT));
      }
      send(f, c.getString("mime", "application/octet-stream"));
      c.resolve();
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void shareFile(PluginCall c) {
    try {
      File f = new File(c.getString("path", ""));
      if (!f.exists() || !inside(f)) {
        c.reject("file not found");
        return;
      }
      send(f, c.getString("mime", "application/octet-stream"));
      c.resolve();
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void openFile(PluginCall c) {
    try {
      File f = new File(c.getString("path", ""));
      if (!f.exists() || !inside(f)) {
        c.reject("file not found");
        return;
      }
      Intent v = new Intent(Intent.ACTION_VIEW);
      v.setDataAndType(uriFor(f), c.getString("mime", "*/*"));
      v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(v);
      c.resolve();
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void biometric(PluginCall c) {
    if (Build.VERSION.SDK_INT < 28) {
      c.reject("unsupported");
      return;
    }
    getActivity().runOnUiThread(() -> {
      try {
        Executor ex = getContext().getMainExecutor();
        BiometricPrompt p = new BiometricPrompt.Builder(getContext())
            .setTitle(c.getString("title", "UGENE To Do"))
            .setNegativeButton(c.getString("cancel", "Cancel"), ex, (d, w) -> c.reject("cancelled"))
            .build();
        p.authenticate(new CancellationSignal(), ex, new BiometricPrompt.AuthenticationCallback() {
          @Override
          public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
            c.resolve();
          }

          @Override
          public void onAuthenticationError(int code, CharSequence m) {
            c.reject(String.valueOf(m));
          }
        });
      } catch (Exception e) {
        c.reject(String.valueOf(e.getMessage()));
      }
    });
  }

  @PluginMethod
  public void writeTag(PluginCall c) {
    NfcAdapter ad = NfcAdapter.getDefaultAdapter(getContext());
    if (ad == null || !ad.isEnabled()) {
      c.reject("NFC غير متاح أو غير مفعّل");
      return;
    }
    final String uri = c.getString("uri", "");
    final android.app.Activity act = getActivity();
    act.runOnUiThread(() -> ad.enableReaderMode(act, (Tag tag) -> {
      try {
        NdefMessage msg = new NdefMessage(new NdefRecord[] {NdefRecord.createUri(uri)});
        Ndef nd = Ndef.get(tag);
        if (nd != null) {
          nd.connect();
          if (!nd.isWritable()) throw new Exception("الشريحة للقراءة فقط");
          nd.writeNdefMessage(msg);
          nd.close();
        } else {
          NdefFormatable f = NdefFormatable.get(tag);
          if (f == null) throw new Exception("شريحة غير مدعومة");
          f.connect();
          f.format(msg);
          f.close();
        }
        c.resolve();
      } catch (Exception e) {
        c.reject(String.valueOf(e.getMessage()));
      } finally {
        act.runOnUiThread(() -> ad.disableReaderMode(act));
      }
    }, NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V, null));
  }

  @PluginMethod
  public void cancelWrite(PluginCall c) {
    try {
      NfcAdapter ad = NfcAdapter.getDefaultAdapter(getContext());
      final android.app.Activity act = getActivity();
      if (ad != null) act.runOnUiThread(() -> ad.disableReaderMode(act));
    } catch (Exception e) {
    }
    c.resolve();
  }
}
