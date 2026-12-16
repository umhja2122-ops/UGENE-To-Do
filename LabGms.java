package com.lab.tasks;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanner;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

/** Google Play services helpers: QR scanning and the lab geofence. */
@CapacitorPlugin(
    name = "LabGms",
    permissions = {@Permission(strings = {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, alias = "location")})
public class LabGms extends Plugin {
  @PluginMethod
  public void scanQr(PluginCall c) {
    try {
      GmsBarcodeScannerOptions o = new GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build();
      GmsBarcodeScanner s = GmsBarcodeScanning.getClient(getContext(), o);
      s.startScan()
          .addOnSuccessListener(b -> {
            JSObject r = new JSObject();
            r.put("text", b.getRawValue());
            c.resolve(r);
          })
          .addOnCanceledListener(() -> c.reject("cancelled"))
          .addOnFailureListener(e -> c.reject(String.valueOf(e.getMessage())));
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void geoStatus(PluginCall c) {
    JSObject r = new JSObject();
    r.put("fine", getPermissionState("location") == PermissionState.GRANTED);
    r.put("bg", Build.VERSION.SDK_INT < 29 || getContext().checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED);
    r.put("on", LabNative.sp(getContext()).getBoolean("geo_on", false));
    c.resolve(r);
  }

  @PluginMethod
  public void getLocation(PluginCall c) {
    if (getPermissionState("location") != PermissionState.GRANTED) {
      requestPermissionForAlias("location", c, "locCb");
      return;
    }
    doLoc(c);
  }

  @PermissionCallback
  private void locCb(PluginCall c) {
    if (getPermissionState("location") == PermissionState.GRANTED) doLoc(c);
    else c.reject("denied");
  }

  @SuppressLint("MissingPermission")
  private void doLoc(PluginCall c) {
    try {
      FusedLocationProviderClient f = LocationServices.getFusedLocationProviderClient(getContext());
      f.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null)
          .addOnSuccessListener((Location l) -> {
            if (l == null) {
              c.reject("no location");
              return;
            }
            JSObject r = new JSObject();
            r.put("lat", l.getLatitude());
            r.put("lng", l.getLongitude());
            c.resolve(r);
          })
          .addOnFailureListener(e -> c.reject(String.valueOf(e.getMessage())));
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void setGeofence(PluginCall c) {
    try {
      double lat = c.getDouble("lat");
      double lng = c.getDouble("lng");
      float rad = c.getInt("radius", 150);
      GeofenceReceiver.register(getContext(), lat, lng, rad)
          .addOnSuccessListener(v -> {
            SharedPreferences.Editor e = LabNative.sp(getContext()).edit();
            e.putBoolean("geo_on", true).putLong("geo_lat", Double.doubleToLongBits(lat)).putLong("geo_lng", Double.doubleToLongBits(lng)).putFloat("geo_r", rad).apply();
            c.resolve();
          })
          .addOnFailureListener(e -> c.reject(String.valueOf(e.getMessage())));
    } catch (Exception e) {
      c.reject(String.valueOf(e.getMessage()));
    }
  }

  @PluginMethod
  public void clearGeofence(PluginCall c) {
    try {
      GeofenceReceiver.clear(getContext());
      LabNative.sp(getContext()).edit().putBoolean("geo_on", false).apply();
    } catch (Exception e) {
    }
    c.resolve();
  }
}
