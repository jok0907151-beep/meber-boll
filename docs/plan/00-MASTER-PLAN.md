# แผนแม่บทการพัฒนา (Master Implementation Plan)
## ระบบสมาชิกฟุตบอล คลองเรียน เอฟซี (`C:\dev\klongrian-fc`)

> **สถานะเอกสาร:** ผ่านการ Review ข้าม Slice แล้ว (ตรวจสอบความสอดคล้องของ Migration, Shared Layouts, APIs, Next.js 16 `cacheComponents` & `src/proxy.ts`, และความปลอดภัย RLS/Auth เรียบร้อย)  
> **Tech Stack:** Next.js 16.5.1 (App Router + `src/proxy.ts` + `cacheComponents: true`), React 19, Tailwind CSS v4, `shadcn/ui`, Supabase (Auth, Postgres, RLS, Storage, RPC), Vercel (Hosting + Cron), LINE Messaging API & LIFF, PWA (+ Capacitor ในอนาคต)  
> **ธีมดีไซน์:** Hybrid Design (`A-clean` สำหรับฝั่งสมาชิก + `C-pro` Layout สำหรับหลังบ้าน คุมโทนขาว + เขียว `#16A34A`/`#15803D` + น้ำเงิน `#1D4ED8`)

---

## 1. เอกสารแผนราย Slice (Slice Plans)

| ลำดับ | Slice | ไฟล์แผน | ระยะเวลาประมาณการ |
|---|---|---|---|
| 1 | **Platform, Shared UI, Security & QA** | [02-platform-qa.md](./02-platform-qa.md) | ~22–28 ชม. (5 Phases, 15 Tasks) |
| 2 | **Finance, Accounting, Reports & Audit** | [03-finance.md](./03-finance.md) | ~32 ชม. (7 Sub-phases) |
| 3 | **LINE OA, Notifications & Payment v2 Auto-Match** | [04-line.md](./04-line.md) | ~16–20 ชม. (5 Phases, 14 Tasks) |
| 4 | **PWA, Passkey, Parent Mode, Schedule, QR Scan & Admin** | [05-app-member.md](./05-app-member.md) | ~7.5–8 วันทำงาน (7 Phases, 14 Tasks) |

---

## 2. ลำดับการพัฒนาและ Dependencies (Roadmap)

```mermaid
flowchart TD
  S0["Phase 1-2 (สร้างแล้ว)<br/>Auth, บัตร+QR, PromptPay+สลิป, คิวตรวจ, เงินสด"] --> P1["Sprint 1: Platform & Security Foundation<br/>Supabase Staging/Prod, 0003 RLS Fix, 0004 PDPA,<br/>admin.ts, proxy.ts, shadcn/ui, Shared Layouts"]
  P1 --> S2A["Sprint 2A: Finance Core (0005)<br/>Wallets, Transfers, รายรับ-จ่าย+ใบเสร็จ, Void,<br/>Overdue Invoices, Payables, Cash Close, Monthly Cron"]
  P1 --> S2B["Sprint 2B: Member & Club Operations (0007)<br/>PWA (manifest/sw/push), Parent Mode,<br/>Events, Announcements, Coach QR Scan, Admin Members/Packages"]
  S2A --> S3A["Sprint 3A: Finance Reports & Audit<br/>รายงานรายเดือน, Export Excel/PDF, Audit Log Viewer"]
  S2B --> S3B["Sprint 3B: WebAuthn Passkey & Re-auth<br/>Passkey Login + Admin Re-auth Modal"]
  S2A --> S4["Sprint 4: LINE OA & Notifications (0006)<br/>Webhook, Link Code/LIFF, Flex Notify, Rich Menu,<br/>Expiring 3d Cron, Broadcast ตามรุ่นอายุ"]
  S2B --> S4
  S4 --> S5["Sprint 5: Payment v2 Auto-Match & QA<br/>Bank Parser, Auto-Match (Flag Default OFF),<br/>Vitest + Playwright E2E + GitHub Actions CI"]
  S3A --> S5
  S3B --> S5
  S5 --> S6["Sprint 6 (Optional Later): Mobile Store<br/>Capacitor Wrap (Play Store / App Store)"]
```

### สรุป Sprint แนะนำ
1. **Sprint 1 (Platform & Security):** รัน `0003` + `0004`, ตั้งค่า Supabase/Vercel/Env, สร้าง `src/lib/supabase/admin.ts`, `shadcn/ui`, `member/layout.tsx` + `admin/layout.tsx` (Hybrid A+C), `src/proxy.ts` และ PDPA
2. **Sprint 2 (Core Business — ทำขนาน 2 สายได้):**
   - **สาย Finance (`0005`):** กระเป๋าเงิน, รายรับ-จ่าย+ใบเสร็จ, Void, ค้างจ่าย/เจ้าหนี้, ปิดยอดเงินสด, Cron ออกบิลรายเดือน
   - **สาย App & Member (`0007`):** PWA + Web Push, Parent Mode, ตารางซ้อม/แข่ง, ประกาศ, Coach QR Scanner (`/coach/scan`), จัดการสมาชิก/แพ็กเกจ/สิทธิ์
3. **Sprint 3 (Reporting & High-Security Auth):** รายงาน + Excel/PDF Export + Audit Log Viewer และ Passkey WebAuthn + Admin Re-auth
4. **Sprint 4 (LINE Ecosystem `0006`):** Webhook, Link Code + LIFF, Flex Message แจ้งเตือนบิล/สลิป/ใกล้หมดอายุ 3 วัน, Rich Menu, Broadcast ตามรุ่นอายุ
5. **Sprint 5 (Payment v2 + Full QA):** Bank Parser + Auto-Match (ปิด flag `auto_match_enabled = false` ไว้ก่อน), Vitest + Playwright E2E + CI และตรวจสอบก่อนเปิดใช้งานจริง
6. **Sprint 6 (ภายหลังเมื่อ PWA เสถียร):** Capacitor Wrap ขึ้น App Store / Google Play

---

## 3. ตารางสรุปจำนวนฟีเจอร์ (Feature Count Table)

| หมวดหมู่ | สร้างแล้ว (Phase 1-2) | Platform & QA | Finance | LINE | App & Member | รวมทั้งหมด |
|---|---:|---:|---:|---:|---:|---:|
| **หน้าจอ (Pages / Screens)** | 5 | 1 (`/privacy`) | 7 (`/admin/finance/*`, `/admin/audit-logs`) | 4 (`/member/link-line`, `/liff/link`, `/admin/line`, `/admin/bank-incoming`) | 10 (`/offline`, `/member/schedule`, `/announcements`, `/profile`, `/coach/scan`, `/admin/events`, `/announcements`, `/members*`, `/packages`, `/settings`) | **27 หน้า** |
| **API Routes (Route Handlers)** | 0 | 3 (`/api/health`, `/api/pdpa/*`) | 3 (`/api/cron/monthly-invoices`, `/api/admin/finance/export/*`) | 5 (`/api/line/webhook`, `/link`, `/api/cron/expiring-memberships`, `/api/admin/line/*`) | 10 (`/api/push/*`, `/api/auth/webauthn/*`, `/api/member/*`, `/api/coach/attendance`) | **21 APIs** |
| **ตารางฐานข้อมูล (Tables)** | 11 | +1 (`pdpa_consents`) | +2 (`payables`, `cash_closes`) | +2 (`line_link_codes`, `line_notifications`) | +6 (`webauthn_*`, `push_subscriptions`, `events`, `attendance`, `announcements`) | **22 ตาราง** |
| **Postgres RPC / Triggers หลัก** | 5 (`approve_payment`, `reject_payment`, `record_cash`, `apply_tx`, `handle_new_user`) | +3 (`is_owner`, `is_club_staff`, guard `role`) | +7 (`transfer_wallet`, `create_transaction`, `void_transaction`, `pay_payable`, `close_daily_cash`, `mark_overdue_invoices`, `revert_tx_on_void`) | +1 (`auto_approve_invoice`) | +1 (`is_parent_of`) | **17 ฟังก์ชัน** |

*(หมายเหตุ: หน้า `/member/bills` สามารถรวมเป็นส่วนประวัติบิลใน `/member` หรือหน้าย่อยภายใต้ Member Shell; ค่าเฉลี่ยหน้าหลักที่ต้องใช้จริงครบทั้ง 18+ หน้าตาม `system_plan.md` และขยายส่วนเสริมเรียบร้อย)*

---

## 4. ลำดับ SQL Migrations (`supabase/migrations/`)

| ลำดับไฟล์ | Slice เจ้าของ | สิ่งที่ทำโดยสรุป |
|---|---|---|
| `0001_init.sql` | *(มีอยู่แล้ว)* | โครงสร้างหลัก 11 ตาราง, `apply_tx()`, `handle_new_user()`, `is_staff()`, RLS เบื้องต้น |
| `0002_payments.sql` | *(มีอยู่แล้ว)* | Bucket `slips`, RPC `approve_payment`, `reject_payment`, `record_cash` |
| `0003_security_rls_fix.sql` | `platform-qa` | ป้องกัน member แก้ `role` ตัวเอง, เพิ่ม `is_owner()`, `is_club_staff()`, partial unique index กัน approve ซ้ำ, จำกัด MIME/ขนาด `slips` |
| `0004_pdpa_consent.sql` | `platform-qa` | ตาราง `pdpa_consents` + RLS |
| `0005_finance.sql` | `finance` | ขยาย `wallets`/`categories`/`transactions`/`invoices` (`overdue`, `billing_month`), แก้ `record_cash` ให้รับ `overdue`, เพิ่ม `payables`, `cash_closes`, bucket `receipts`, RPCs การเงิน + `revert_tx_on_void()` |
| `0006_line_and_auto_match.sql` | `line` | ขยาย `profiles` (`line_user_id`), เพิ่ม `line_link_codes`, `line_notifications`, ขยาย `bank_incoming`, RPC `auto_approve_invoice` (รับ `unpaid`/`overdue`) |
| `0007_app_member_features.sql` | `app-member` | ขยาย `profiles` (`parent_id`, `avatar_url`, `jersey_number`), `packages`, เพิ่ม `webauthn_*`, `push_subscriptions`, `events`, `attendance`, `announcements`, ฟังก์ชัน `is_parent_of()` |

---

## 5. สิ่งที่เจ้าของชมรมต้องเตรียม (Owner Checklist: Accounts, Keys & Costs)

### 5.1 บัญชีและ Keys ที่ต้องเตรียม
1. **GitHub Account (Private Repo)** — เก็บซอร์สโค้ดและรัน GitHub Actions CI
2. **Supabase (2 Projects: Staging & Production, Region: `ap-southeast-1` Singapore):**
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - ตั้งค่า Phone OTP Provider (หรือ Email/LINE) ใน Supabase Auth
3. **Vercel Account (เชื่อม GitHub Repo):**
   - Domain เริ่มต้น `klongrian-fc.vercel.app` (หรือ Custom Domain `.com` / `.in.th` ภายหลัง)
   - ตั้งค่า `CRON_SECRET` (สุ่ม 32+ chars) สำหรับ Vercel Cron (ใช้ร่วมกัน 2 Cron Jobs ใน `vercel.json` กลาง)
4. **LINE Developers & LINE OA:**
   - สร้าง Messaging API Channel → `LINE_CHANNEL_ID`, `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`
   - สร้าง LIFF App (สำหรับปุ่มเชื่อมบัญชีครั้งเดียว) → `NEXT_PUBLIC_LINE_LIFF_ID`
   - ออกแบบภาพ Rich Menu ขนาด `2500×843 px` (`public/line/rich-menu.png`)
   - *(สำหรับ v2 Auto-Match)* เตรียมกลุ่ม/บัญชีส่งต่อข้อความแจ้งเตือนธนาคารเข้า Webhook และระบุ ID ใน `settings.line_bank_feed_sources`
5. **Security & Push Keys (สร้างเองได้ฟรีด้วย CLI):**
   - VAPID Key Pair (`npx web-push generate-vapid-keys`) → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
   - `REAUTH_SECRET` (สุ่ม 32+ bytes) สำหรับ Signed Cookie ยืนยันตัวตนแอดมิน
   - `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`, `WEBAUTHN_ORIGIN`
6. **ข้อมูลชมรมจริง:**
   - เบอร์/เลขบัตร PromptPay ของชมรม (`settings.promptpay_id`)
   - ไฟล์ฟอนต์ภาษาไทย (`Sarabun-Regular.ttf`, `Sarabun-Bold.ttf`) สำหรับ PDF Export
   - *(ภายหลังหากขึ้น Store)* บัญชี Google Play Console ($25 ครั้งเดียว) และ Apple Developer Program ($99/ปี)

### 5.2 ประมาณการค่าใช้จ่ายรายเดือน
| รายการ | ช่วงเริ่มต้น (สมาชิก < 300 คน) | เมื่อโตขึ้น (Production เต็มรูปแบบ) |
|---|---|---|
| **Vercel** | Hobby Plan **฿0/เดือน** (รองรับได้ 2 Cron Jobs พอดีกับแผนนี้) | Pro Plan ~$20/เดือน (~฿700) หากทีมใช้หลายคนหรือต้องการ Cron ถี่ขึ้น |
| **Supabase** | Free Plan **฿0/เดือน** (ต้องใช้ `scripts/backup-db.ps1` สำรองข้อมูลเอง) | Pro Plan ~$25/เดือน (~฿875) ได้ Automated Daily Backups + Storage มากขึ้น |
| **LINE OA & Messaging API** | Free Plan **฿0/เดือน** (ส่ง Push ฟรี 300 ข้อความ/เดือน; Reply ฟรีไม่จำกัด) | Basic Plan ~฿1,200/เดือน (เมื่อ Push/Broadcast เกินโควตาฟรี) |
| **SMS OTP (ถ้าเปิด Phone OTP)** | ตามผู้ให้บริการ (Twilio / ThaiBulkSMS ~฿0.30–1.50/OTP) | แนะนำใช้ **LINE Login / Passkey / Email** เป็นหลักเพื่อลดค่า SMS |

---

## 6. ความเสี่ยงหลักและแนวทางป้องกัน (Key Risks & Mitigations)

| ความเสี่ยง | ผลกระทบ | แนวทางป้องกันในแผน |
|---|---|---|
| **1. Next.js 16 `cacheComponents: true` Build Error** | หน้า Dynamic ที่อ่าน `cookies()` / `auth.getUser()` อาจ Build ไม่ผ่าน | บังคับใช้ `<Suspense>` หรือ `export const instant = false;` ใน `admin/layout.tsx`, `member/layout.tsx` และทุกหน้า Dynamic |
| **2. บิลสถานะ `overdue` จ่ายไม่ได้** | เมื่อ Cron เปลี่ยนบิลจาก `unpaid` → `overdue` สมาชิกอาจจ่ายเงินสดหรือ Auto-match ไม่ได้ | แก้ `record_cash`, `auto_approve_invoice`, `auto-match.ts` และหน้าจ่ายเงินสมาชิกให้รับ `status IN ('unpaid', 'overdue')` |
| **3. สมาชิกสมัครด้วยเบอร์โทร (ไม่มี Email) ใช้ Passkey ไม่ได้** | `admin.auth.admin.generateLink({ type: 'magiclink', email })` ต้องการ `email` | กำหนด Synthetic Internal Email ให้ผู้ใช้ที่ไม่มี Email ก่อนผูก Passkey และเรียก `verifyOtp` ผ่าน SSR `createClient()` |
| **4. Bank Notification Format เปลี่ยน (Payment v2)** | Parser อ่านข้อความแจ้งเตือนธนาคารผิดพลาดหรือตัดบิลผิดคน | ปิด `settings.auto_match_enabled = false` เป็นค่าเริ่มต้น, จับคู่ด้วย `unique_amount` เฉพาะ 1-to-1 ที่ไม่กำกวม, เคสกำกวมส่งเข้าคิว `/admin/bank-incoming` ให้แอดมินตรวจ |
| **5. `vercel.json` ชนกัน & Vercel Hobby Cron Limit** | Hobby Plan จำกัด 2 Cron Jobs และไฟล์ `vercel.json` มีได้ไฟล์เดียว | รวม Cron ทั้ง 2 ตัว (`/api/cron/monthly-invoices` และ `/api/cron/expiring-memberships`) ไว้ใน `vercel.json` กลางไฟล์เดียว และเช็ค `!process.env.CRON_SECRET` ก่อนตรวจ Header |
| **6. ช่องโหว่ RLS แก้ไข `role` ตัวเอง** | สมาชิกอาจยิง API ยกระดับสิทธิ์เป็น `owner` | ปิดช่องโหว่ตั้งแต่ `0003_security_rls_fix.sql` ด้วย Trigger/Policy ห้าม non-owner แก้คอลัมน์ `role` และมีชุดเทสต์ RLS ใน CI |
