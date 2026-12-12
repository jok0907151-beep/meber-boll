# แผนการพัฒนา Slice: App & Member Features (คลองเรียน เอฟซี)

> **ขอบเขต**: PWA (Manifest, Icons, Service Worker, Install Prompt, Web Push), Passkey / Fingerprint Login (WebAuthn) + Re-auth ก่อน Admin Approve, ตารางซ้อม/แข่ง (Events & Schedule), สแกน QR เช็คชื่อโดยโค้ช (Camera), ประกาศชมรม (Announcements), โปรไฟล์สมาชิก & Parent Mode, จัดการสมาชิก/แพ็กเกจ/รุ่นอายุ/สิทธิ์ในหลังบ้าน และแนวทาง Capacitor Wrap สำหรับ Play Store / App Store
>
> **อ้างอิงโค้ดปัจจุบัน**: `C:\dev\klongrian-fc` (Next.js 16.5.1 App Router, `src/proxy.ts`, Tailwind v4, `@supabase/ssr`, `jsqr` ติดตั้งแล้ว) และแนวทางดีไซน์ Hybrid จาก `COMPARISON.md` (ฝั่งสมาชิกใช้ A-clean + `เหลือ N วัน`, ฝั่งหลังบ้านใช้ C-pro Sidebar + Table/Detail Pane ด้วยโทนสีขาว + เขียว `#16A34A` / `#15803D` + น้ำเงิน `#1D4ED8`)

---

## 1. สถาปัตยกรรมและข้อตกลงทางเทคนิค (Architecture Decisions)

1. **Next.js 16 & Routing Protection**:
   - โปรเจกต์ใช้ `src/proxy.ts` (แทน `middleware.ts`) และเปิด `cacheComponents: true` ใน `next.config.ts` ดังนั้นหน้า dynamic ที่อ่าน cookies/session ต้องใส่ `export const instant = false;` หรือครอบด้วย `<Suspense>`
   - ใช้ `src/proxy.ts` (ที่อัปเดต matcher ครอบคลุม `/coach/:path*`, `/api/admin/:path*`, `/api/coach/:path*` จากแผน `02-platform-qa.md`) และตรวจสอบสิทธิ์ `role` ในแต่ละ Server Component / Route Handler
2. **PWA บน Next.js 16 Turbopack**:
   - ไม่ใช้ `next-pwa` (มักมีปัญหากับ Turbopack) แต่ใช้ `src/app/manifest.ts` (Next.js built-in Metadata API) + `public/sw.js` ที่เขียนเองแบบ clean (Network-first สำหรับ HTML/API, Cache-first สำหรับ static assets และรับ event `push` / `notificationclick`)
3. **Passkey (WebAuthn) + Supabase Auth**:
   - ใช้ `@simplewebauthn/server` และ `@simplewebauthn/browser` (ไม่ผูกกับ Supabase MFA เพื่อให้รองรับ Passwordless Login ด้วยลายนิ้วมือ/Face ID ได้เต็มรูปแบบ)
   - **กรณีสมาชิกไม่มีอีเมล (สมัครด้วยเบอร์โทร/LINE)**: `admin.auth.admin.generateLink({ type: "magiclink", email })` จะล้มเหลวหาก `user.email` เป็นค่าว่าง ดังนั้นตอนลงทะเบียน Passkey (`/api/auth/webauthn/register/verify`) ถ้า `user.email` ไม่มี ให้กำหนด synthetic internal email (เช่น `<user_id>@passkey.klongrian.local` และ `email_confirm: true` ผ่าน `admin.auth.admin.updateUserById`) ก่อนผูก Passkey
   - เมื่อยืนยัน Passkey ใน `/api/auth/webauthn/login/verify` ผ่านแล้ว ใช้ `createAdminClient()` จาก `src/lib/supabase/admin.ts` (`02-platform-qa.md`) เรียก `generateLink({ type: "magiclink", email })` แล้วนำ `properties.hashed_token` ไปเรียก `supabase.auth.verifyOtp({ token_hash, type: "magiclink" })` ผ่าน SSR `createClient()` (`src/lib/supabase/server.ts`) เพื่อออก session cookie มาตรฐานของ `@supabase/ssr`
   - **Admin Re-auth**: ก่อนกด `approve`, `reject`, หรือ `recordCash` ให้ตรวจ cookie `klongrian_reauth` (httpOnly signed HMAC cookie อายุ 5 นาที) ที่ออกให้หลังยืนยัน WebAuthn assertion โดยประสานลำดับใน `src/app/admin/actions.ts` ร่วมกับแผน `04-line.md`: `verifyReauthCookie(user.id)` ก่อน → เรียก Supabase RPC → เรียก `notifyMember(...)` ใน `try/catch` (กรณี staff ที่ login ด้วย Phone/LINE และยังไม่มีทั้ง Passkey และรหัสผ่าน ให้ `ReauthModal` พาไปลงทะเบียน Passkey ครั้งแรกหรือยืนยัน OTP/รหัสผ่านก่อนดำเนินการ)
4. **Parent Mode (ผู้ปกครองดูแลบุตรหลานหลายคน)**:
   - ใน `0001_init.sql` ตาราง `profiles.id` มี FK ชี้ไป `auth.users(id)` ดังนั้นเมื่อผู้ปกครองเพิ่มบุตรหลานผ่านหน้าเว็บ (`/api/member/children`) ระบบจะสร้าง placeholder user ผ่าน `supabase.auth.admin.createUser` (ตั้ง `email` เป็น synthetic ภายใน + `app_metadata: { managed_by_parent: parentId }`) และบันทึก `parent_id` ใน `profiles`
   - วิธีนี้ทำให้ `memberships`, `invoices`, `payments`, `attendance`, และ `MemberQR` (`value={activeMemberId}`) ใช้งานร่วมกันได้ทันทีโดยไม่พัง FK เดิม และควบคุมสิทธิ์ผ่าน RLS helper `is_parent_of(uuid)` + cookie `active_member_id`
5. **ดีไซน์และ Accessibility (จาก `COMPARISON.md`)**:
   - ฝั่งสมาชิก: `max-w-md w-full`, ตัวอักษรเนื้อหาอย่างน้อย `14px` (`text-sm`), ใช้ `bg-primary-dark` (`#15803D`) บนพื้นที่มีตัวอักษรขาวขนาดเล็กเพื่อผ่าน contrast, Fixed bottom nav ใส่ `pb-[env(safe-area-inset-bottom)]`
   - ฝั่งแอดมิน: C-pro layout (Sidebar + KPI strip + Table/Detail) ใช้ `text-secondary` (`#1D4ED8`) และ `bg-primary` (`#16A34A`)

---

## 2. Environment Variables & Packages ที่ต้องเพิ่ม

### NPM Packages
```bash
npm install @simplewebauthn/server @simplewebauthn/browser web-push lucide-react
npm install -D @types/web-push
```
*(หมายเหตุ: `jsqr` และ `qrcode.react` มีอยู่แล้วใน `package.json`)*

### Environment Variables (`.env.local` และ Vercel)
| Variable | ฝั่ง | คำอธิบาย |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | ใช้สำหรับสร้าง child user (Parent Mode), WebAuthn session bridging และส่ง Web Push |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Client + Server | VAPID Public Key สำหรับ `pushManager.subscribe` |
| `VAPID_PRIVATE_KEY` | Server only | VAPID Private Key สำหรับ `web-push` |
| `VAPID_SUBJECT` | Server only | เช่น `mailto:admin@klongrianfc.com` |
| `WEBAUTHN_RP_ID` | Server only | โดเมนจริง เช่น `localhost` (dev) หรือ `klongrian-fc.vercel.app` (prod) |
| `WEBAUTHN_RP_NAME` | Server only | `"คลองเรียน เอฟซี"` |
| `WEBAUTHN_ORIGIN` | Server only | เช่น `http://localhost:3000` หรือ `https://klongrian-fc.vercel.app` |
| `REAUTH_SECRET` | Server only | Secret string 32+ bytes สำหรับเซ็น HMAC cookie `klongrian_reauth` |

---

## 3. Database Migration (`supabase/migrations/0007_app_member_features.sql`)

สร้างไฟล์ `C:\dev\klongrian-fc\supabase\migrations\0007_app_member_features.sql` (ต่อจาก `0003`–`0004` ของ `02-platform-qa.md`, `0005` ของ `03-finance.md`, และ `0006` ของ `04-line.md`) ครอบคลุม:
1. **ขยาย `profiles`**:
   - `parent_id uuid references profiles(id) on delete set null`
   - `avatar_url text`
   - `jersey_number text`
   - `updated_at timestamptz default now()`
2. **ขยาย `packages`**:
   - `description text`
   - `target_age_group text` (null = ทุกกลุ่ม)
3. **ตาราง `settings` เพิ่มเติม**:
   - Seed key `'age_groups'` ค่า `'["U8","U10","U12","U14","U16","U18","Open","Veteran"]'`
4. **ตาราง `webauthn_credentials`**:
   - `id text primary key` (credentialID base64url)
   - `user_id uuid not null references profiles(id) on delete cascade`
   - `public_key bytea not null`
   - `counter bigint not null default 0`
   - `transports text[]`
   - `device_name text`
   - `created_at timestamptz default now()`
   - `last_used_at timestamptz`
5. **ตาราง `webauthn_challenges`**:
   - `id uuid primary key default gen_random_uuid()`
   - `user_id uuid references profiles(id) on delete cascade` (nullable สำหรับ passwordless login)
   - `challenge text not null`
   - `type text not null check (type in ('registration','authentication','reauth'))`
   - `expires_at timestamptz not null default (now() + interval '5 minutes')`
6. **ตาราง `push_subscriptions`**:
   - `id bigserial primary key`
   - `user_id uuid not null references profiles(id) on delete cascade`
   - `endpoint text not null unique`
   - `p256dh text not null`
   - `auth text not null`
   - `user_agent text`
   - `created_at timestamptz default now()`
7. **ตาราง `events`**:
   - `id serial primary key`
   - `type text not null check (type in ('training','match'))`
   - `title text not null`
   - `description text`
   - `start_at timestamptz not null`
   - `end_at timestamptz`
   - `location text not null default 'สนามคลองเรียน 2'`
   - `age_group text` (null = ทุกรุ่น)
   - `created_by uuid references profiles(id)`
   - `created_at timestamptz default now()`
8. **ตาราง `attendance`**:
   - `id bigserial primary key`
   - `event_id int not null references events(id) on delete cascade`
   - `member_id uuid not null references profiles(id) on delete cascade`
   - `status text not null default 'present' check (status in ('present','late'))`
   - `checked_by uuid references profiles(id)`
   - `checked_at timestamptz default now()`
   - `unique (event_id, member_id)`
9. **ตาราง `announcements`**:
   - `id serial primary key`
   - `title text not null`
   - `body text not null`
   - `target_group text not null default 'all'`
   - `pinned boolean not null default false`
   - `published_at timestamptz not null default now()`
   - `created_by uuid references profiles(id)`
10. **RLS Helper Functions & Policies**:
    - ใช้ `is_owner()` และ `is_club_staff()` (`owner`, `finance`, `coach`) จาก `0003_security_rls_fix.sql` (`02-platform-qa.md`) โดยไม่สร้าง `is_coach_or_staff` ซ้ำ
    - สร้างเพิ่มเฉพาะ `is_parent_of(target_id uuid)`: `exists(select 1 from profiles where id = target_id and parent_id = auth.uid())`
    - อัปเดต policies ของ `profiles`, `memberships`, `invoices`, `payments` ให้รองรับ `is_parent_of(member_id)` และ `is_club_staff()` (สำหรับอ่านข้อมูลสมาชิกเพื่อเช็คชื่อ)
    - ตั้ง RLS ให้ `webauthn_credentials`, `push_subscriptions`, `events`, `attendance`, `announcements`

---

## 4. แผนงานรายเฟส (Phased Implementation Plan)

### Phase 1: Database Migration, Role Helpers & Navigation Integration
**ประมาณการ**: 0.5 วัน

#### Task 1.1: สร้าง Migration `0007_app_member_features.sql` และ Role Helpers
- **ไฟล์สร้างใหม่**:
  - `supabase/migrations/0007_app_member_features.sql`
  - `src/lib/auth/roles.ts` (helper `getCurrentProfile()`, `requireRole(roles[])`)
- **ใช้ร่วมกับ Slice อื่น (`02-platform-qa.md`)**:
  - ใช้ `src/lib/supabase/admin.ts` และ `src/proxy.ts` จาก `02-platform-qa.md` (ไม่สร้างซ้ำ)
- **Acceptance Test**:
  - รัน migration `0007_app_member_features.sql` ต่อจาก `0003`–`0006` ผ่านโดยไม่มี error
  - ทดสอบเรียก `is_parent_of()` และ `is_club_staff()` ใน SQL Editor ได้ผลลัพธ์ถูกต้องตาม role
  - เข้า `/coach/scan` โดยไม่ล็อกอิน ต้องถูก `src/proxy.ts` redirect ไป `/login`

#### Task 1.2: เชื่อมต่อ Navigation Shell (ต่อยอดจาก `02-platform-qa.md`)
- **ใช้ร่วมกับ Slice อื่น (`02-platform-qa.md`)**:
  - ใช้ `src/components/layout/bottom-nav.tsx`, `src/components/layout/admin-sidebar.tsx`, `src/app/member/layout.tsx` และ `src/app/admin/layout.tsx` ที่สร้างใน `02-platform-qa.md` เป็นหลัก (ไม่สร้าง `member-nav.tsx` หรือ `admin-shell.tsx` ซ้ำ)
- **ไฟล์แก้ไข**:
  - `src/app/member/layout.tsx` — เพิ่ม `<ParentSwitcher />` บน header และ `<InstallPrompt />`
- **Acceptance Test**:
  - เปิด `/member` บน viewport 375x812 (iPhone SE/13) ไม่ล้นจอ, Bottom Nav ไม่ทับเนื้อหา, มี `safe-area-inset-bottom`
  - เปิด `/admin` บน desktop 1280px แสดง Sidebar ซ้ายครบทุกเมนูรวมถึงลิงก์ `/coach/scan` และบนมือถือพับเป็นปุ่มเมนูได้

---

### Phase 2: PWA (Manifest, Icons, Service Worker, Install Prompt, Web Push)
**ประมาณการ**: 1 วัน

#### Task 2.1: Web App Manifest & Icons
- **ไฟล์สร้างใหม่**:
  - `src/app/manifest.ts` — คืนค่า `MetadataRoute.Manifest`: `name: "คลองเรียน เอฟซี"`, `short_name: "คลองเรียน FC"`, `start_url: "/member"`, `display: "standalone"`, `background_color: "#ffffff"`, `theme_color: "#16a34a"`, `icons` (192x192, 512x512, maskable)
  - `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/apple-touch-icon.png`
- **ไฟล์แก้ไข**:
  - `src/app/layout.tsx` — เพิ่ม `appleWebApp: { capable: true, title: "คลองเรียน FC", statusBarStyle: "default" }` และ `icons: { apple: "/icons/apple-touch-icon.png" }`
- **Acceptance Test**:
  - เปิด DevTools → Application → Manifest ไม่พบ warning/error, เห็น icon 192 & 512 ครบ

#### Task 2.2: Service Worker & Install Prompt Banner
- **ไฟล์สร้างใหม่**:
  - `public/sw.js` — จัดการ `install` (skipWaiting), `activate` (clients.claim + ล้าง cache เก่า), `fetch` (cache static `/icons/*`, fallback offline page `/offline`), `push` (แสดง notification ภาษาไทย + badge), `notificationclick` (เปิด URL เป้าหมาย)
  - `src/app/offline/page.tsx` — หน้าแจ้งเตือนเมื่อไม่มีอินเทอร์เน็ต
  - `src/components/pwa/sw-register.tsx` — Client component เรียก `navigator.serviceWorker.register("/sw.js")`
  - `src/components/pwa/install-prompt.tsx` — จับ event `beforeinstallprompt` แสดงปุ่ม "ติดตั้งแอปลงหน้าจอ" (และแสดงคำแนะนำกด Share → Add to Home Screen สำหรับ iOS Safari โดยเก็บสถานะการปิดไว้ใน `localStorage`)
- **ไฟล์แก้ไข**:
  - `src/app/layout.tsx` — ฝัง `<SwRegister />`
  - `src/app/member/layout.tsx` — ฝัง `<InstallPrompt />`
- **Acceptance Test**:
  - Lighthouse PWA check ผ่าน installable criteria
  - กดปุ่มติดตั้งบน Chrome Android/Desktop เรียก native install prompt ได้; บน iOS Safari แสดงวิธี Add to Home Screen

#### Task 2.3: Web Push Notification System
- **ไฟล์สร้างใหม่**:
  - `src/lib/push/web-push.ts` — ตั้งค่า `web-push` VAPID details และ helper `sendPushToUsers(userIds[], payload)` (ลบ subscription ที่ได้ status `410 Gone` อัตโนมัติ)
  - `src/app/api/push/subscribe/route.ts` — `POST` บันทึก subscription ลง `push_subscriptions`, `DELETE` ยกเลิกการรับแจ้งเตือน
  - `src/app/api/push/send/route.ts` — `POST` สำหรับ Admin/Coach ส่งแจ้งเตือนตาม `target_group` หรือรายบุคคล
  - `src/components/pwa/push-toggle.tsx` — ปุ่มเปิด/ปิดการแจ้งเตือนในหน้า `/member/profile`
- **Acceptance Test**:
  - กดเปิดรับแจ้งเตือนบน browser → บันทึกแถวใหม่ใน `push_subscriptions`
  - ทดสอบยิง `POST /api/push/send` → ได้รับ desktop/mobile notification และเมื่อคลิกเปิดไปหน้า `/member/announcements`

---

### Phase 3: Passkey / Fingerprint Login (WebAuthn) & Admin Re-Auth
**ประมาณการ**: 1.5 วัน

#### Task 3.1: WebAuthn Server Helpers & Endpoints (Register + Login)
- **ไฟล์สร้างใหม่**:
  - `src/lib/auth/webauthn.ts` — config `rpName`, `rpID`, `origin` และ helper บันทึก/ดึง challenge จาก `webauthn_challenges`
  - `src/app/api/auth/webauthn/register/options/route.ts` — `POST` (ต้องล็อกอิน) เรียก `generateRegistrationOptions`
  - `src/app/api/auth/webauthn/register/verify/route.ts` — `POST` เรียก `verifyRegistrationResponse` (ถ้า `user.email` ว่างจากการสมัครด้วยเบอร์โทร/LINE ให้กำหนด synthetic internal email `<user_id>@passkey.klongrian.local` ผ่าน `createAdminClient()` ก่อน) แล้วบันทึกลง `webauthn_credentials`
  - `src/app/api/auth/webauthn/login/options/route.ts` — `POST` (ไม่ต้องล็อกอิน, รับ `email` หรือ discoverable credential) เรียก `generateAuthenticationOptions`
  - `src/app/api/auth/webauthn/login/verify/route.ts` — `POST` ตรวจ `verifyAuthenticationResponse`, อัปเดต `counter` & `last_used_at`, เรียก `createAdminClient().auth.admin.generateLink({ type: "magiclink", email })` แล้วนำ `properties.hashed_token` ไปเรียก `verifyOtp({ token_hash, type: "magiclink" })` ผ่าน SSR `createClient()` เพื่อออก session cookie มาตรฐาน
  - `src/app/api/auth/webauthn/credentials/[id]/route.ts` — `DELETE` ลบ Passkey ของตัวเอง
- **Acceptance Test**:
  - ลงทะเบียน Passkey ด้วย Chrome Virtual Authenticator (DevTools → WebAuthn) สำเร็จและเห็นข้อมูลใน `webauthn_credentials`
  - ออกจากระบบ แล้วกด "เข้าสู่ระบบด้วยลายนิ้วมือ / Passkey" เข้าสู่ `/member` ได้โดยไม่ต้องพิมพ์รหัสผ่าน

#### Task 3.2: UI ปุ่ม Passkey ในหน้า Login และหน้า Profile
- **ไฟล์สร้างใหม่**:
  - `src/components/auth/passkey-login-button.tsx` — เรียก `startAuthentication()` จาก `@simplewebauthn/browser`
  - `src/components/auth/passkey-manager.tsx` — แสดงรายการ Passkey ที่ผูกไว้, ปุ่ม "เพิ่มลายนิ้วมือ / Face ID", ปุ่มลบ
- **ไฟล์แก้ไข**:
  - `src/app/login/page.tsx` — เพิ่มปุ่ม `<PasskeyLoginButton />` ใต้ฟอร์ม login
- **Acceptance Test**:
  - หน้า `/login` แสดงปุ่ม Passkey ชัดเจน, เมื่อยกเลิก prompt จาก OS แสดงข้อความภาษาไทยสุภาพไม่ crash

#### Task 3.3: Admin Re-Authentication ก่อน Approve / Reject / Record Cash
- **ไฟล์สร้างใหม่**:
  - `src/lib/auth/reauth.ts` — ฟังก์ชันสร้างและตรวจสอบ signed httpOnly cookie `klongrian_reauth` (อายุ 5 นาที) ด้วย `REAUTH_SECRET`
  - `src/app/api/auth/webauthn/reauth/options/route.ts` — `POST` ออก challenge `type = 'reauth'`
  - `src/app/api/auth/webauthn/reauth/verify/route.ts` — `POST` ตรวจ WebAuthn assertion ของผู้ใช้ปัจจุบัน แล้ว set cookie `klongrian_reauth`
  - `src/components/auth/reauth-modal.tsx` — Modal ขอสแกนลายนิ้วมือ/Face ID (กรณี staff ที่ login ด้วย Phone/LINE และยังไม่มีทั้ง Passkey และรหัสผ่าน ให้แสดงปุ่ม "ผูก Passkey ตอนนี้" หรือยืนยันรหัสผ่าน/OTP) เมื่อ `actions.ts` คืนสถานะ `REAUTH_REQUIRED`
- **ไฟล์แก้ไข (ประสานกับ `04-line.md`)**:
  - `src/app/admin/actions.ts` — ใน `approve()`, `reject()`, และ `recordCash()` วางลำดับเป็น: `verifyReauthCookie(user.id)` ก่อน → เรียก Supabase RPC → เรียก `notifyMember(...)` (`04-line.md`) ภายใน `try/catch` (non-blocking)
  - `src/app/admin/review-buttons.tsx` — รองรับการเปิด `ReauthModal` แล้ว retry action อัตโนมัติหลังยืนยันตัวตนสำเร็จ
- **Acceptance Test**:
  - กดยืนยันสลิปเมื่อไม่มี `klongrian_reauth` cookie → แสดง `ReauthModal` และไม่เรียก RPC `approve_payment`
  - ยืนยัน Passkey ใน modal สำเร็จ → กดอนุมัติซ้ำได้ทันทีภายใน 5 นาทีโดยไม่ต้องสแกนซ้ำทุกใบ

---

### Phase 4: Member Profile, Parent Mode & Family Switcher
**ประมาณการ**: 1 วัน

#### Task 4.1: API & Helper สำหรับ Parent Mode (เพิ่มบุตรหลาน & สลับโปรไฟล์)
- **ไฟล์สร้างใหม่**:
  - `src/lib/auth/active-member.ts` — อ่าน/ตั้งค่า cookie `active_member_id` พร้อมตรวจสอบว่า `active_member_id` เป็น `user.id` หรือ `is_parent_of` เท่านั้น (ป้องกัน IDOR)
  - `src/app/api/member/children/route.ts` — `GET` รายชื่อบุตรหลานในความดูแล, `POST` เพิ่มบุตรหลาน (สร้าง user ผ่าน admin API + อัปเดต `profiles` ด้วย `parent_id = user.id`, `full_name`, `birth_date`, `age_group`)
  - `src/app/api/member/switch/route.ts` — `POST` ตั้งค่า cookie `active_member_id`
- **ไฟล์แก้ไข**:
  - `src/app/member/page.tsx` — ใช้ `getActiveMemberId()` แทน `user!.id` ในการดึงบัตรสมาชิก, QR (`<MemberQR value={activeMemberId} />`), วันคงเหลือ (`เหลือ N วัน`), และบิลค้างชำระ
  - `src/app/member/pay/[id]/page.tsx` — ตรวจสิทธิ์บิลของทั้งตัวเองและบุตรหลาน
- **Acceptance Test**:
  - ผู้ปกครองเพิ่มบุตรหลานชื่อ "น้องต้นกล้า (U10)" → สลับโปรไฟล์ใน `ParentSwitcher` → หน้า `/member` แสดงบัตรสมาชิก, QR และบิลของน้องต้นกล้า

#### Task 4.2: หน้าโปรไฟล์สมาชิก (`/member/profile`)
- **ไฟล์สร้างใหม่**:
  - `src/app/member/profile/page.tsx` — Server Component โหลดข้อมูลโปรไฟล์, รายชื่อบุตรหลาน, รายการ Passkeys
  - `src/app/member/profile/profile-form.tsx` — ฟอร์มแก้ไข `full_name`, `phone`, `bank_account_name`, `birth_date`, `age_group`, `parent_name`, `jersey_number` + ปุ่ม `<PasskeyManager />` + `<PushToggle />` + ส่วนจัดการบุตรหลาน
  - `src/components/member/parent-switcher.tsx` — Dropdown/Pill สลับตัวตนระหว่างผู้ปกครองและบุตรหลานบน header ของ `/member`
  - `src/app/member/profile/actions.ts` — Server Action `updateProfile`
- **Acceptance Test**:
  - แก้ไข `bank_account_name` และ `age_group` แล้วบันทึก → รีเฟรชหน้าข้อมูลยังคงอยู่และอัปเดตใน `profiles`

---

### Phase 5: Events, Schedule, Announcements & Coach QR Attendance Scanner
**ประมาณการ**: 1.5 วัน

#### Task 5.1: ตารางซ้อม/แข่ง (`/member/schedule`) และประกาศชมรม (`/member/announcements`)
- **ไฟล์สร้างใหม่**:
  - `src/app/member/schedule/page.tsx` — แสดงรายการซ้อมและแมตช์ที่กำลังจะมาถึง (กรองตาม `age_group` ของสมาชิกที่เลือกอยู่ หรือทั้งหมด), แสดง badge "เช็คชื่อแล้ว" หากมี record ใน `attendance`
  - `src/app/member/announcements/page.tsx` — แสดงประกาศทั้งหมดโดยปักหมุด (`pinned`) ไว้บนสุด และกรองตาม `target_group`
- **ไฟล์แก้ไข**:
  - `src/app/member/page.tsx` — เพิ่มการ์ดสรุป "ซ้อม/แข่งถัดไป 1 รายการ" และ "ประกาศล่าสุด" ใต้ส่วนบิลค้างชำระ (คงความกระชับแบบ A-clean)
- **Acceptance Test**:
  - สมาชิกกลุ่ม `U12` เห็นกิจกรรมสำหรับ `U12` และกิจกรรมทั่วไป (`age_group IS NULL`), ไม่เห็นกิจกรรมเฉพาะ `U18`

#### Task 5.2: Coach QR Attendance Scanner (`/coach/scan`)
- **ไฟล์สร้างใหม่**:
  - `src/app/coach/scan/page.tsx` — ตรวจสิทธิ์ `role in ('owner','finance','coach')` โหลดรายการ `events` วันนี้/ล่าสุด
  - `src/app/coach/scan/qr-scanner.tsx` — Client Component เปิดกล้องหลัง (`facingMode: "environment"`), วาด frame ลง `<canvas>` แล้วถอดรหัสด้วย `jsqr` (ที่ติดตั้งไว้แล้ว), มี fallback ช่องค้นหาชื่อ/เบอร์สำหรับเช็คชื่อแบบ manual, มี debounce 3 วินาทีป้องกันสแกนซ้ำติดกัน
  - `src/app/api/coach/attendance/route.ts` — `POST` รับ `{ event_id, member_id, status }` ตรวจ role โค้ช/staff, ตรวจสอบสถานะสมาชิก (`active` หรือ `expired`) แล้ว `upsert` ลง `attendance` พร้อมคืนข้อมูลชื่อสมาชิก + รุ่นอายุ + สถานะสมาชิกเพื่อแสดงผลทันที
- **Acceptance Test**:
  - เปิด `/coach/scan` ด้วยบัญชี `coach` → สแกน QR จากหน้า `/member` ของสมาชิก → แสดงชื่อสมาชิก + สถานะ "ใช้งานอยู่/หมดอายุ" + บันทึกลง `attendance` (สแกนซ้ำคนเดิมในกิจกรรมเดิมไม่ error ด้วย `onConflict` / upsert)

#### Task 5.3: Admin จัดการตารางซ้อม/แข่ง & ประกาศ (`/admin/events`, `/admin/announcements`)
- **ไฟล์สร้างใหม่**:
  - `src/app/admin/events/page.tsx` + `src/app/admin/events/actions.ts` — สร้าง/แก้ไข/ลบ `events` + ดูรายชื่อผู้เช็คชื่อในแต่ละกิจกรรม
  - `src/app/admin/announcements/page.tsx` + `src/app/admin/announcements/actions.ts` — สร้าง/ปักหมุด/ลบ `announcements` พร้อม checkbox "ส่ง Web Push แจ้งเตือนสมาชิกกลุ่มเป้าหมายทันที"
- **Acceptance Test**:
  - แอดมินสร้างประกาศใหม่พร้อมติ๊กส่ง Web Push → บันทึกลง `announcements` และยิง push ไปยังสมาชิกกลุ่มนั้น

---

### Phase 6: Admin Member Management, Packages, Age Groups & Roles
**ประมาณการ**: 1.5 วัน

#### Task 6.1: จัดการสมาชิก (`/admin/members` & `/admin/members/[id]`)
- **ไฟล์สร้างใหม่**:
  - `src/app/admin/members/page.tsx` — ตารางสมาชิก (C-pro style) ค้นหาตามชื่อ/เบอร์, กรองตาม `age_group`, `role`, สถานะแพ็กเกจ (`active`, `expiring_7d`, `expired`, `none`)
  - `src/app/admin/members/[id]/page.tsx` — หน้ารายละเอียดสมาชิก: ข้อมูลส่วนตัว, ประวัติการชำระเงิน, ประวัติการเข้าซ้อม, ฟอร์มออกบิล/ต่ออายุแพ็กเกจให้สมาชิก, เปลี่ยน `age_group`, และเปลี่ยน `role` (เฉพาะ `owner` เท่านั้นที่แก้ `role` ได้)
  - `src/app/admin/members/actions.ts` — Server Actions: `updateMemberAdmin`, `updateMemberRole` (ตรวจ `is_owner()` + บันทึก `audit_logs`), `createInvoiceForMember` (เรียก `generateUniqueAmount` จาก `03-finance.md` เพื่อคำนวณ `unique_amount` ไม่ให้ชนกัน)
- **Acceptance Test**:
  - `finance` ไม่สามารถเปลี่ยน `role` ของผู้ใช้อื่นได้ (ถูก block ทั้ง UI และ Server Action)
  - `owner` เปลี่ยน `role` ของสมาชิกเป็น `coach` สำเร็จ และมี record ใน `audit_logs`
  - ออกบิลใหม่ให้สมาชิก → บิลปรากฏในหน้า `/member` ของสมาชิกคนนั้นทันที

#### Task 6.2: จัดการแพ็กเกจ, รุ่นอายุ และตั้งค่า (`/admin/packages`, `/admin/settings`)
- **ไฟล์สร้างใหม่**:
  - `src/app/admin/packages/page.tsx` + `src/app/admin/packages/actions.ts` — เพิ่ม/แก้ไข/เปิด-ปิด (`active`) แพ็กเกจในตาราง `packages`
  - `src/app/admin/settings/page.tsx` + `src/app/admin/settings/actions.ts` — ตั้งค่า `promptpay_id`, จัดการรายการ `age_groups` ใน `settings`, สวิตช์ v2 `auto_match_enabled` (default `false`), และลิงก์ไปยัง `/admin/audit-logs` (ของ `03-finance.md` ไม่สร้างตาราง Audit Log ซ้ำ)
- **Acceptance Test**:
  - ปิดการใช้งานแพ็กเกจ "รายครั้ง" (`active = false`) → ไม่แสดงให้เลือกเมื่อสร้างบิลใหม่ แต่บิล/สมาชิกเดิมไม่กระทบ
  - เพิ่มรุ่นอายุ `"U20"` ใน `/admin/settings` → แสดงในตัวเลือกหน้าโปรไฟล์และหน้าจัดการสมาชิก

---

### Phase 7: Capacitor Wrap Preparation (Play Store / App Store)
**ประมาณการ**: 0.5–1 วัน (ทำหลัง PWA เสถียรแล้ว)

#### Task 7.1: ตั้งค่า Capacitor Shell ชี้ไป Production URL
- **Packages**: `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android`, `@capacitor/camera`, `@capacitor/push-notifications`, `@capacitor/haptics`, `@capacitor/splash-screen`
- **ไฟล์สร้างใหม่**:
  - `capacitor.config.ts` — ตั้ง `appId: "com.klongrianfc.app"`, `appName: "คลองเรียน เอฟซี"`, `server: { url: process.env.CAPACITOR_SERVER_URL, cleartext: false }` (ใช้ Live URL ของ Vercel เพื่อรักษา SSR/Server Actions/Cookies)
  - `public/.well-known/apple-app-site-association` — สำหรับ WebAuthn Passkeys (`webcredentials`) และ Universal Links บน iOS
  - `public/.well-known/assetlinks.json` — สำหรับ Digital Asset Links (Passkeys + App Links) บน Android
  - `docs/capacitor-release-checklist.md` — ขั้นตอนตั้งค่า `NSCameraUsageDescription` ใน `Info.plist`, `CAMERA`/`POST_NOTIFICATIONS` ใน `AndroidManifest.xml`, และการ build `.aab` / `.ipa`
- **Acceptance Test**:
  - รัน `npx cap sync` ผ่านโดยไม่มี error
  - ไฟล์ `/.well-known/apple-app-site-association` และ `/.well-known/assetlinks.json` เปิดผ่าน HTTPS ได้ด้วย `Content-Type: application/json`

---

## 5. สรุปลำดับงานและประมาณการเวลา

| Phase | รายละเอียดหลัก | ประมาณการ |
|---|---|---|
| Phase 1 | Migration `0007`, Role Helpers, เชื่อม Layout `02-platform-qa.md` | 0.5 วัน |
| Phase 2 | PWA Manifest, Icons, `sw.js`, Install Prompt, Web Push | 1.0 วัน |
| Phase 3 | WebAuthn Passkey Login + Admin Re-auth Modal | 1.5 วัน |
| Phase 4 | Member Profile, Parent Mode & Family Switcher | 1.0 วัน |
| Phase 5 | Schedule, Announcements & Coach QR Camera Scanner (`jsqr`) | 1.5 วัน |
| Phase 6 | Admin Members, Packages, Age Groups, Roles & Settings | 1.5 วัน |
| Phase 7 | Capacitor Wrap & Store Readiness (ทำหลัง Deploy PWA) | 0.5–1.0 วัน |
| **รวมทั้งหมด** | | **7.5–8.0 วันทำงาน** |
