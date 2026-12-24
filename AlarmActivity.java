package com.lab.tasks;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** شاشة المنبّه فوق شاشة القفل: زرا تأكيد وغفوة فقط. */
public class AlarmActivity extends Activity {
  static AlarmActivity cur;

  @Override
  protected void onCreate(Bundle b) {
    super.onCreate(b);
    cur = this;
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true);
      setTurnScreenOn(true);
    } else {
      getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
    }
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    Intent in = getIntent();
    final int id = in.getIntExtra("id", 0);
    final String tid = in.getStringExtra("tid");
    final String title = in.getStringExtra("title");
    final String body = in.getStringExtra("body");

    LinearLayout root = new LinearLayout(this);
    root.setOrientation(LinearLayout.VERTICAL);
    root.setGravity(Gravity.CENTER);
    root.setBackgroundColor(Color.parseColor("#0B2A3D"));
    root.setPadding(48, 48, 48, 48);
    root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

    TextView t = new TextView(this);
    t.setText(title == null ? "UGENE To Do" : title);
    t.setTextColor(Color.WHITE);
    t.setTextSize(28);
    t.setTypeface(Typeface.DEFAULT_BOLD);
    t.setGravity(Gravity.CENTER);
    root.addView(t);

    TextView s = new TextView(this);
    s.setText(body == null ? "" : body);
    s.setTextColor(Color.parseColor("#BFE0F3"));
    s.setTextSize(18);
    s.setGravity(Gravity.CENTER);
    s.setPadding(0, 24, 0, 64);
    root.addView(s);

    Button ok = new Button(this);
    ok.setText("تأكيد");
    ok.setTextSize(22);
    ok.setOnClickListener(new View.OnClickListener() {
      @Override
      public void onClick(View v) {
        send(AlarmReceiver.ACK, id, title, body, tid);
      }
    });
    root.addView(ok, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 180));

    Button zz = new Button(this);
    zz.setText("غفوة 5 دقائق");
    zz.setTextSize(18);
    zz.setOnClickListener(new View.OnClickListener() {
      @Override
      public void onClick(View v) {
        send(AlarmReceiver.SNOOZE, id, title, body, tid);
      }
    });
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 140);
    lp.topMargin = 32;
    root.addView(zz, lp);

    setContentView(root);
  }

  private void send(String act, int id, String title, String body, String tid) {
    Intent a = new Intent(this, AlarmReceiver.class);
    a.setAction(act);
    a.putExtra("id", id);
    a.putExtra("title", title);
    a.putExtra("body", body);
    a.putExtra("tid", tid);
    sendBroadcast(a);
    finish();
  }

  @Override
  public void onBackPressed() {
    // لا يُغلق إلا بالتأكيد أو الغفوة
  }

  @Override
  protected void onDestroy() {
    if (cur == this) cur = null;
    super.onDestroy();
  }
}
