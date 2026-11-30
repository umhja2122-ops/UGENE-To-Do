package com.lab.tasks;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(SystemTools.class);
    super.onCreate(savedInstanceState);
  }
}
