package com.lab.tasks;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(SystemTools.class);
    super.onCreate(savedInstanceState);
    Snap.handleIntent(this, getIntent());
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    Snap.handleIntent(this, intent);
  }
}
