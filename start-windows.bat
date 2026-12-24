@echo off
chcp 65001 >nul
rem عدّل القيم التالية ثم شغّل الملف بنقرتين. يحتاج Node.js من nodejs.org
set TOKEN=CHANGE-ME-TO-A-LONG-SECRET
set PORTAL_CODE=
set LAB_NAME=مختبر يوجين العلمي
rem مجلد حفظ النتائج المرفوعة (يمكن أن يكون مجلداً مشتركاً على الشبكة):
rem set UPLOAD_DIR=D:\LabResults
rem لتفعيل المساعد الذكي عبر السيرفر دون وضع المفتاح في الهواتف:
rem set ANTHROPIC_API_KEY=sk-ant-...
set WWW_DIR=..\www
node server.js
pause
