#!/usr/bin/env python3
"""Patch the generated Capacitor Android project. Usage: patch_android.py <android_dir> <tier>
tier 1 = core native features (no Google Play services), tier 2 = Play-services features."""
import re, sys, os

root, tier = sys.argv[1], int(sys.argv[2])
man = os.path.join(root, 'app/src/main/AndroidManifest.xml')
gr = os.path.join(root, 'app/build.gradle')
m = open(man, encoding='utf-8').read()
g = open(gr, encoding='utf-8').read()

def perms(names):
    out = ''
    for n in names:
        tag = f'<uses-permission android:name="android.permission.{n}" />'
        if f'android.permission.{n}"' not in m:
            out += '    ' + tag + '\n'
    return out

def insert_before(text, marker, add, last=False):
    i = text.rindex(marker) if last else text.index(marker)
    return text[:i] + add + text[i:]

if tier == 1:
    p = perms(['USE_FULL_SCREEN_INTENT', 'USE_BIOMETRIC', 'NFC'])
    p += '    <uses-feature android:name="android.hardware.nfc" android:required="false" />\n'
    filters = '''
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
'''
    comps = '''
        <receiver android:name=".AlarmReceiver" android:exported="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
        <receiver android:name=".TasksWidget" android:exported="false" android:label="UGENE To Do">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/tasks_widget_info" />
        </receiver>
'''
    dep = "    implementation 'com.google.zxing:core:3.5.3'\n"
else:
    p = perms(['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION'])
    filters = ''
    comps = '''
        <receiver android:name=".GeofenceReceiver" android:exported="true" />
        <receiver android:name=".GeoBootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
'''
    dep = "    implementation 'com.google.android.gms:play-services-code-scanner:16.1.0'\n    implementation 'com.google.android.gms:play-services-location:21.3.0'\n"

# permissions / features go right before <application
m = insert_before(m, '<application', p)
# intent filters go at the end of the MainActivity element
if filters:
    a = m.index('.MainActivity')
    end = m.index('</activity>', a)
    m = m[:end] + filters.lstrip('\n') + '        ' + m[end:]
# receivers go before </application>
m = insert_before(m, '</application>', comps, last=True)
# gradle dependency
g, n = re.subn(r'(^dependencies\s*\{\s*\n)', lambda x: x.group(1) + dep, g, count=1, flags=re.M)
assert n == 1, 'dependencies block not found'
open(man, 'w', encoding='utf-8').write(m)
open(gr, 'w', encoding='utf-8').write(g)
print('patched tier', tier)
