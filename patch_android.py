#!/usr/bin/env python3
"""يعدّل ملفات أندرويد المولَّدة من Capacitor: الأذونات، فلاتر المشاركة والروابط،
المستقبِلات والخدمات، ومكتبات Gradle. يفشل بوضوح إن لم يجد ما يتوقعه."""
import re
import sys
from xml.dom import minidom

MANIFEST = "android/app/src/main/AndroidManifest.xml"
GRADLE = "android/app/build.gradle"

PERMS = [
    "READ_CALENDAR", "WRITE_CALENDAR", "POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM",
    "USE_EXACT_ALARM", "RECEIVE_BOOT_COMPLETED", "VIBRATE", "WAKE_LOCK",
    "USE_FULL_SCREEN_INTENT", "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "USE_BIOMETRIC", "NFC", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION",
    "ACCESS_BACKGROUND_LOCATION", "INTERNET", "ACCESS_NETWORK_STATE",
]
FEATURES = [
    ("android.hardware.nfc", "false"),
    ("android.hardware.location", "false"),
    ("android.hardware.fingerprint", "false"),
]

FILTERS = """
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="ugene" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.nfc.action.NDEF_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:scheme="ugene" />
            </intent-filter>
"""

COMPONENTS = """
        <receiver android:name=".AlarmReceiver" android:exported="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
        <receiver android:name=".GeoReceiver" android:exported="true" />
        <receiver android:name=".TodayWidget" android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_info" />
        </receiver>
        <service android:name=".AlarmService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
        <activity
            android:name=".AlarmActivity"
            android:exported="false"
            android:showWhenLocked="true"
            android:turnScreenOn="true"
            android:excludeFromRecents="true"
            android:launchMode="singleInstance"
            android:theme="@android:style/Theme.Material.NoActionBar" />
"""

DEPS = (
    "    implementation 'com.google.android.gms:play-services-location:21.3.0'\n"
    "    implementation 'com.google.android.gms:play-services-code-scanner:16.1.0'\n"
)


def fail(msg):
    print("PATCH ERROR: " + msg)
    sys.exit(1)


def patch_manifest():
    s = open(MANIFEST, encoding="utf-8").read()
    if "ugene_patched" in s:
        print("manifest already patched")
        return
    if "<application" not in s or "</application>" not in s:
        fail("<application> not found in manifest")
    if 'android:name=".MainActivity"' not in s or "</activity>" not in s:
        fail("MainActivity not found in manifest")

    head = ""
    for p in PERMS:
        if 'android.permission.%s"' % p not in s:
            head += '    <uses-permission android:name="android.permission.%s" />\n' % p
    for n, r in FEATURES:
        if '"%s"' % n not in s:
            head += '    <uses-feature android:name="%s" android:required="%s" />\n' % (n, r)
    s = s.replace("<application", head + "    <!-- ugene_patched -->\n    <application", 1)
    if "usesCleartextTraffic" not in s:
        s = s.replace("<application", '<application android:usesCleartextTraffic="true"', 1)
    # فلاتر MainActivity: قبل أول </activity> (MainActivity هي الأولى في قالب Capacitor)
    i = s.index('android:name=".MainActivity"')
    j = s.index("</activity>", i)
    s = s[:j] + FILTERS + "        " + s[j:]
    s = s.replace("</application>", COMPONENTS + "    </application>", 1)
    minidom.parseString(s.encode("utf-8"))  # يتحقق أن XML سليم
    open(MANIFEST, "w", encoding="utf-8").write(s)
    print("manifest patched")


def patch_gradle():
    s = open(GRADLE, encoding="utf-8").read()
    if "play-services-code-scanner" in s:
        print("gradle already patched")
        return
    s2, n = re.subn(r"^dependencies\s*\{", "dependencies {\n" + DEPS.rstrip("\n"), s, count=1, flags=re.M)
    if n != 1:
        fail("dependencies block not found in app/build.gradle")
    open(GRADLE, "w", encoding="utf-8").write(s2)
    print("gradle patched")


if __name__ == "__main__":
    patch_manifest()
    patch_gradle()
