package com.lab.tasks;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(SystemTools.class);
    // Optional native plugins: registered only when present in the build.
    for (String n : new String[] {"com.lab.tasks.LabNative", "com.lab.tasks.LabGms"}) {
      try {
        registerPlugin(Class.forName(n).asSubclass(Plugin.class));
      } catch (Throwable t) {
      }
    }
    super.onCreate(savedInstanceState);
  }
}
