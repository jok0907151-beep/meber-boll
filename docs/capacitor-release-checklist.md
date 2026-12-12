# คู่มือเตรียมนำแอป คลองเรียน เอฟซี ขึ้น Google Play Store & Apple App Store (Capacitor)

## 1. ก่อนเริ่ม (Prerequisites)
- Deploy เว็บขึ้น Production (`https://klongrian-fc.vercel.app` หรือโดเมนจริง) ให้เสถียรก่อน
- สมัคร **Google Play Console** ($25 ครั้งเดียว) และ **Apple Developer Program** ($99/ปี)

## 2. เพิ่ม Native Platforms
```bash
npm install -D @capacitor/cli
npx cap add android
npx cap add ios   # ต้องรันบน macOS ที่มี Xcode
npx cap sync
```

## 3. ตั้งค่า Permissions
- **Android (`android/app/src/main/AndroidManifest.xml`):**
  - `android.permission.CAMERA` (สำหรับโค้ชสแกน QR เช็กชื่อ)
  - `android.permission.POST_NOTIFICATIONS` (สำหรับแจ้งเตือน Android 13+)
- **iOS (`ios/App/App/Info.plist`):**
  - `NSCameraUsageDescription`: `"ใช้กล้องเพื่อสแกน QR บัตรสมาชิกเข้าซ้อม"`
  - `NSFaceIDUsageDescription`: `"ใช้ Face ID เพื่อเข้าสู่ระบบและยืนยันตัวตน"`

## 4. ตั้งค่า Passkeys & Universal Links
1. แก้ `TEAMID` ใน `public/.well-known/apple-app-site-association` เป็น Apple Team ID จริง
2. แก้ `REPLACE_WITH_PLAY_CONSOLE_SHA256_FINGERPRINT` ใน `public/.well-known/assetlinks.json` เป็น SHA-256 ของ Keystore จริง
3. ตรวจสอบว่าไฟล์ทั้งสองเปิดผ่าน HTTPS ได้ด้วย `Content-Type: application/json`

## 5. Build & Upload
- **Android:** เปิด `android/` ด้วย Android Studio → Build → Generate Signed App Bundle (`.aab`) → อัปโหลดเข้า Google Play Console
- **iOS:** เปิด `ios/App/App.xcworkspace` ด้วย Xcode → Archive → Distribute App → App Store Connect
