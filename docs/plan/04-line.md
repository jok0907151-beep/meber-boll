# แผนการพัฒนา Slice LINE: LINE OA, การแจ้งเตือน, Rich Menu และ Payment v2 Auto-Match

**โปรเจกต์:** ระบบสมาชิกฟุตบอล คลองเรียน เอฟซี (`C:\dev\klongrian-fc`)  
**Tech Stack:** Next.js 16 (App Router + `src/proxy.ts`), Tailwind CSS v4, Supabase (Postgres + RLS + RPC), Vercel, LINE Messaging API & LIFF  
**ธีมดีไซน์:** ขาว + เขียว (`#16A34A` / `#15803D`) + น้ำเงิน (`#1D4ED8`) · ฝั่งสมาชิกใช้ Design A (`max-w-md w-full`), ฝั่งแอดมินใช้ Layout C + Token A  
**ประมาณการเวลารวม:** ~16–20 ชั่วโมง (แบ่งเป็น 5 Phases, 14 Tasks)

---

## ภาพรวมสถาปัตยกรรม

```
LINE User / Bank Feed Group
   │
   ▼  POST /api/line/webhook (ตรวจ x-line-signature ด้วย HMAC-SHA256)
┌─────────────────────────────────────────────────────────────────┐
│ Next.js Route Handler (Vercel)                                  │
│  ├─ follow / unfollow ──▶ อัปเดตสถานะใน profiles                │
│  ├─ text "KR-XXXXXX"  ──▶ จับคู่ line_link_codes → ผูก userId  │
│  ├─ postback          ──▶ ตอบสถานะสมาชิก / บิลค้างชำระ        │
│  └─ bank notification ──▶ (เฉพาะกลุ่ม/บัญชีที่อนุญาต + flag เปิด)│
│                           └─ parse → bank_incoming → auto_approve│
└─────────────────────────────────────────────────────────────────┘
   ▲
   │ Push / Multicast (Flex Message)
┌──┴──────────────────────────────────────────────────────────────┐
│ src/lib/line/client.ts & templates.ts                           │
│  ├─ Admin Approve/Reject (src/app/admin/actions.ts)             │
│  ├─ New Bill / Event / Announcement Triggers                    │
│  ├─ Broadcast by age_group (/api/admin/line/broadcast)          │
│  └─ Vercel Cron (/api/cron/expiring-memberships)                │
└─────────────────────────────────────────────────────────────────┘
```

---

## ตัวแปรสภาพแวดล้อม (Environment Variables)

เพิ่มใน `.env.local` และ Vercel Project Settings (ห้ามใช้ prefix `NEXT_PUBLIC_` กับ Secret):

| ตัวแปร | คำอธิบาย | ใช้ที่ไหน |
|---|---|---|
| `LINE_CHANNEL_ID` | Channel ID ของ LINE Messaging API | Verify LIFF ID Token |
| `LINE_CHANNEL_SECRET` | Channel Secret สำหรับตรวจ `x-line-signature` | `/api/line/webhook` |
| `LINE_CHANNEL_ACCESS_TOKEN` | Long-lived Channel Access Token | ส่ง Push / Multicast / Reply / Rich Menu |
| `NEXT_PUBLIC_LINE_LIFF_ID` | LIFF ID สำหรับหน้าผูกบัญชีแบบกดครั้งเดียว | `/liff/link` (Client) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service Role Key สำหรับ Webhook & Cron (Bypass RLS) | `src/lib/supabase/admin.ts` |
| `CRON_SECRET` | Secret สำหรับยืนยันตัวตน Vercel Cron | `/api/cron/expiring-memberships` |
| `LINE_ADMIN_NOTIFY_TO` | (Optional) `userId` หรือ `groupId` แอดมินสำหรับแจ้งเตือนยอดโอนไม่ตรง | Auto-match fallback |

---

## Phase 1: ฐานข้อมูล และ Environment (~2 ชม.)

> **Dependency:** ใช้ `src/lib/supabase/admin.ts` (`createAdminClient()`) ที่สร้างไว้ใน `02-platform-qa.md` (Phase P1) ร่วมกัน ไม่ต้องสร้างซ้ำ

### Task 1.1: สร้าง SQL Migration สำหรับ LINE และ Payment v2
- **ไฟล์ที่จะสร้าง:** `supabase/migrations/0006_line_and_auto_match.sql`
- **รายละเอียด:**
  1. เพิ่มคอลัมน์ใน `profiles`:
     - `line_user_id text unique`
     - `line_linked_at timestamptz`
     - `line_display_name text`
  2. สร้างตาราง `line_link_codes` สำหรับรหัสผูกบัญชีชั่วคราว (OTP 6 หลัก):
     - `code text primary key` (เช่น `KR-482910`)
     - `member_id uuid not null references profiles(id) on delete cascade`
     - `expires_at timestamptz not null` (TTL 10 นาที)
     - `used_at timestamptz`
     - `created_at timestamptz default now()`
     - เปิด RLS: `member_id = auth.uid()` สำหรับ `SELECT` / `INSERT`
  3. สร้างตาราง `line_notifications` สำหรับบันทึก Log และป้องกันการส่งซ้ำ (Idempotency):
     - `id bigserial primary key`
     - `member_id uuid references profiles(id) on delete set null`
     - `line_user_id text`
     - `type text not null` (`new_bill`, `slip_approved`, `slip_rejected`, `expiring_3d`, `event`, `announcement`, `broadcast`, `auto_approved`)
     - `ref_key text unique` (เช่น `expiring_3d:12:2026-05-01` เพื่อกันส่งซ้ำในวันเดียวกัน)
     - `status text not null default 'sent'` (`sent` | `failed` | `skipped`)
     - `error_message text`
     - `created_at timestamptz default now()`
     - เปิด RLS: `is_staff()` สำหรับ `SELECT`
  4. ขยายตาราง `bank_incoming` (ที่มีอยู่แล้วใน `0001_init.sql`):
     - `add column if not exists bank_code text`
     - `add column if not exists source_user_id text`
     - `add column if not exists parse_status text default 'pending'` (`pending` | `matched` | `unmatched` | `ambiguous` | `dismissed`)
     - `add column if not exists created_at timestamptz default now()`
  5. เพิ่มค่าเริ่มต้นใน `settings`:
     - `('line_bank_feed_sources', '[]')` — รายการ `userId` / `groupId` ที่อนุญาตให้ส่งข้อความแจ้งเตือนเงินเข้าจากธนาคาร
  6. สร้าง RPC `auto_approve_invoice(inv_id int, bank_in_id int, p_amount numeric, p_ref text)` (`SECURITY DEFINER`):
     - ตรวจสอบ `invoices` (`WHERE id = inv_id AND status IN ('unpaid', 'overdue') FOR UPDATE`) — รองรับทั้งบิลปกติและบิลเลยกำหนด (`overdue`)
     - ตรวจสอบ `bank_incoming` (`WHERE id = bank_in_id AND matched_payment_id IS NULL FOR UPDATE`)
     - Insert `payments` (`method = 'auto'`, `status = 'approved'`, `match_score = 100`, `slip_ref = p_ref`)
     - Update `invoices` (`status = 'paid'`)
     - Insert/extend `memberships` (logic เดียวกับ `approve_payment` ใน `0002_payments.sql`: `greatest(coalesce(last_end, current_date), current_date) + pk.duration_days`)
     - Insert `transactions` เข้ากระเป๋า `bank` หมวด `ค่าสมาชิก`
     - Update `bank_incoming` (`matched_payment_id = new_payment_id`, `parse_status = 'matched'`)
     - Insert `audit_logs` (`actor_id = null`, `action = 'auto_approve'`, `entity = 'payment'`)
     - `REVOKE ALL ON FUNCTION auto_approve_invoice(int, int, numeric, text) FROM PUBLIC, anon, authenticated;` และ `GRANT EXECUTE ... TO service_role;`
- **Acceptance Test:**
  - รัน `supabase db push` หรือ `supabase migration up` ผ่านโดยไม่ Error (ต่อจาก `0005_finance.sql`)
  - ทดสอบเรียก `auto_approve_invoice` ด้วย `authenticated` user ต้องถูกปฏิเสธ (`permission denied`) และเรียกด้วย `service_role` ต้องอัปเดต `invoices` (ทั้ง `unpaid` และ `overdue`), `payments`, `memberships`, `transactions`, `wallets.balance` และ `bank_incoming` ครบถ้วนแบบ Atomic

---

## Phase 2: LINE Messaging API Client, Signature Verification และ Webhook (~3.5 ชม.)

### Task 2.1: สร้าง LINE Signature Verifier และ Messaging API Client
- **ไฟล์ที่จะสร้าง:**
  - `src/lib/line/verify.ts`
  - `src/lib/line/client.ts`
- **รายละเอียด:**
  - `verify.ts`: ฟังก์ชัน `verifyLineSignature(rawBody: string, signature: string | null): boolean` ใช้ `crypto.createHmac("sha256", process.env.LINE_CHANNEL_SECRET!)` แปลงเป็น `base64` แล้วเทียบด้วย `crypto.timingSafeEqual` (ตรวจความยาว Buffer ก่อนเทียบ)
  - `client.ts`: Wrapper เรียก LINE Messaging API (`https://api.line.me/v2/bot/...`) ด้วย `fetch` พร้อม `Authorization: Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}`:
    - `replyMessage(replyToken: string, messages: LineMessage[])`
    - `pushMessage(to: string, messages: LineMessage[])`
    - `multicastMessage(toList: string[], messages: LineMessage[])` — แบ่ง chunk ละไม่เกิน 500 `userId` อัตโนมัติตามข้อจำกัด LINE API
    - `getUserProfile(userId: string)` — ดึง `displayName` มาเก็บตอนผูกบัญชี
- **Acceptance Test:**
  - Unit test `verifyLineSignature`: signature ถูกต้องคืน `true`, ผิด/ว่าง/ความยาวไม่เท่ากันคืน `false`
  - Unit test `multicastMessage`: input 1,200 `userId`s ถูกแบ่งยิงเป็น 3 requests (500 + 500 + 200)

### Task 2.2: สร้าง Webhook Endpoint (`/api/line/webhook`)
- **ไฟล์ที่จะสร้าง:** `src/app/api/line/webhook/route.ts`
- **หมายเหตุ Routing (`src/proxy.ts`):** `matcher` ปัจจุบันคือ `["/member/:path*", "/admin/:path*"]` ดังนั้น `/api/line/webhook` จะไม่ถูก redirect ไป `/login`
- **รายละเอียด:**
  - อ่าน `const rawBody = await req.text()` ก่อน parse JSON
  - ตรวจ `verifyLineSignature(rawBody, req.headers.get("x-line-signature"))` — ถ้าไม่ผ่าน return `401 Unauthorized`
  - วนลูป `events` จาก payload:
    1. `event.type === "follow"`: ตอบข้อความต้อนรับ + แนะนำวิธีกดผูกบัญชีสมาชิกหรือส่งรหัส `KR-XXXXXX`
    2. `event.type === "unfollow"`: เคลียร์หรือบันทึกว่าผู้ใช้บล็อก OA (เลือกเก็บ log เพื่อไม่ให้ส่ง push ไปหาบัญชีที่บล็อก)
    3. `event.type === "message"` (`text`):
       - ถ้ารูปแบบตรง `^KR-[A-Z0-9]{6}$` (case-insensitive): เรียกฟังก์ชันผูกบัญชีจาก `line_link_codes` (ตรวจไม่หมดอายุ + ยังไม่ถูกใช้) → อัปเดต `profiles.line_user_id` → ตอบยืนยันชื่อสมาชิก
       - ถ้าข้อความมาจาก `source.userId` หรือ `source.groupId` ที่อยู่ใน `settings.line_bank_feed_sources`: ส่งต่อให้ Payment v2 Auto-Match Handler (Phase 5)
    4. `event.type === "postback"`:
       - `action=my_status`: ดึงข้อมูล `memberships` และ `invoices` ค้างชำระของ `profiles` ที่มี `line_user_id` ตรงกัน แล้วตอบกลับเป็น Flex Message
       - `action=how_to_link`: ตอบวิธีผูกบัญชี + ลิงก์ไป `/member/link-line`
  - คืนค่า `NextResponse.json({ ok: true })` (HTTP 200) เสมอเมื่อ signature ผ่าน
- **Acceptance Test:**
  - ยิง `POST /api/line/webhook` ด้วย signature ปลอม → ได้ `401`
  - ยิง `POST /api/line/webhook` ด้วย `follow` event + signature ถูกต้อง → ได้ `200` และเรียก `replyMessage`
  - ส่งรหัส `KR-XXXXXX` ที่ยังไม่หมดอายุ → `profiles.line_user_id` ถูกบันทึก และ `line_link_codes.used_at` ถูกอัปเดต

---

## Phase 3: การผูกบัญชีสมาชิก (Link Code + LIFF) (~3 ชม.)

### Task 3.1: ระบบสร้างรหัสผูกบัญชี (Link Code) สำหรับสมาชิก
- **ไฟล์ที่จะสร้าง:**
  - `src/app/member/link-line/page.tsx`
  - `src/app/member/link-line/actions.ts`
  - `src/app/member/link-line/link-code-card.tsx`
- **ไฟล์ที่จะแก้ไข:**
  - `src/app/member/page.tsx` — เพิ่มแบนเนอร์/ปุ่ม "เชื่อมต่อ LINE เพื่อรับแจ้งเตือน" (แสดงเมื่อ `profile.line_user_id` เป็น `null` หรือแสดงสถานะ "เชื่อมต่อแล้ว ✅" พร้อมปุ่มยกเลิก)
- **รายละเอียด:**
  - Server Action `generateLinkCode()`: สร้างรหัสสุ่ม `KR-` + 6 ตัวอักษร/ตัวเลข (ตัดตัวสับสน `0/O, 1/I`), บันทึกลง `line_link_codes` พร้อม `expires_at = now() + 10 minutes`
  - UI (Design A, `max-w-md w-full`): แสดงรหัสตัวใหญ่กด Copy ได้ + ปุ่มเปิด LINE OA (`https://line.me/R/ti/p/@...`) + นับถอยหลัง 10 นาที + ปุ่มยกเลิกการเชื่อมต่อ `unlinkLine()`
- **Acceptance Test:**
  - สมาชิกเข้า `/member/link-line` กดสร้างรหัส → ได้รหัส `KR-XXXXXX` ใน DB และแสดงบนหน้าจอ
  - เมื่อส่งรหัสในแชท LINE แล้วรีเฟรชหน้า `/member` → แสดงสถานะเชื่อมต่อ LINE แล้ว

### Task 3.2: ระบบผูกบัญชีอัตโนมัติผ่าน LIFF (One-tap Link)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/liff/link/page.tsx`
  - `src/app/api/line/link/route.ts`
- **แพ็กเกจที่อาจเพิ่ม (หรือโหลด SDK):** `@line/liff` (`npm install @line/liff`)
- **รายละเอียด:**
  - `/liff/link`: init `liff.init({ liffId: process.env.NEXT_PUBLIC_LINE_LIFF_ID! })` → ถ้ายังไม่ login ให้ `liff.login()` → ดึง `idToken = liff.getIDToken()`
  - ตรวจสอบ session Supabase ของผู้ใช้บน browser ถ้ายังไม่ login ให้ redirect ไป `/login?next=/liff/link`
  - เรียก `POST /api/line/link` พร้อม `{ idToken }`
  - `/api/line/link`: ตรวจสอบ Supabase user ปัจจุบัน (`createClient()`), ยืนยัน `idToken` กับ `https://api.line.me/oauth2/v2.1/verify` (`client_id = LINE_CHANNEL_ID`) → ได้ `sub` (`line_user_id`) และ `name` → อัปเดต `profiles.line_user_id`
- **Acceptance Test:**
  - ส่ง `idToken` ที่ไม่ถูกต้องไปที่ `POST /api/line/link` → ได้ `401`
  - ส่ง `idToken` ที่ถูกต้องพร้อม session สมาชิก → `profiles.line_user_id` อัปเดตตรงกับ `sub`

---

## Phase 4: ระบบแจ้งเตือน (Notifications), Broadcast ตามรุ่นอายุ และ Rich Menu (~5 ชม.)

### Task 4.1: เทมเพลต Flex Message และ Notification Service
- **ไฟล์ที่จะสร้าง:**
  - `src/lib/line/templates.ts`
  - `src/lib/line/notify.ts`
- **รายละเอียด:**
  - `templates.ts`: สร้าง Flex Message JSON ที่คุมโทน `#16A34A` / `#1D4ED8` / ขาว สำหรับ:
    1. `buildNewBillFlex(invoiceId, packageName, uniqueAmount, dueDate, payUrl)`
    2. `buildPaymentApprovedFlex(invoiceId, amount, packageName, endDate)`
    3. `buildPaymentRejectedFlex(invoiceId, reason, retryUrl)`
    4. `buildExpiringFlex(memberName, packageName, endDate, daysLeft, renewUrl)`
    5. `buildEventFlex(title, type, startAt, location, ageGroup)`
    6. `buildAnnouncementFlex(title, body, ageGroup)`
  - `notify.ts`: ฟังก์ชันส่งข้อความพร้อมบันทึก `line_notifications` และกันซ้ำด้วย `ref_key`:
    - `notifyMember(memberId, type, refKey, messages)` — ดึง `line_user_id` จาก `profiles`, ถ้าไม่มีให้บันทึก `skipped` และไม่โยน Error
    - `notifyByAgeGroup(ageGroup, type, refKeyPrefix, messages)` — query `profiles` ที่มี `line_user_id IS NOT NULL` (กรอง `age_group` ถ้าไม่ใช่ `'all'`), ส่งแบบ `multicastMessage`

### Task 4.2: เชื่อมแจ้งเตือนผลตรวจสลิป (Approve / Reject) และบิลใหม่
- **ไฟล์ที่จะแก้ไข:**
  - `src/app/admin/actions.ts`
- **รายละเอียด:**
  - **ประสานงานร่วมกับ `05-app-member.md`:** ลำดับการทำงานใน `approve(id)` และ `reject(id, reason)` คือ `verifyReauthCookie()` (จาก `05-app-member.md`) → เรียก RPC `approve_payment` / `reject_payment` → ดึงข้อมูล `invoice` + `member_id` + `end_date` แล้วเรียก `notifyMember(...)` ภายใน `try/catch` (ถ้า LINE API ล่ม ให้ log ลง `line_notifications` เป็น `failed` แต่ไม่ทำให้การอนุมัติสลิปพัง)
  - เตรียมฟังก์ชัน `notifyNewBill(invoiceId)` สำหรับให้ Flow สร้างบิล (`03-finance.md` / `/api/cron/monthly-invoices`) เรียกใช้ได้ทันที
- **Acceptance Test:**
  - แอดมินกดอนุมัติสลิปของสมาชิกที่ผูก LINE แล้ว → สมาชิกได้รับ Flex Message ยืนยันพร้อมวันหมดอายุใหม่ และมีแถวใน `line_notifications`
  - กรณี `LINE_CHANNEL_ACCESS_TOKEN` ผิดพลาด → การอนุมัติใน DB ยังสำเร็จปกติ และ `line_notifications.status = 'failed'`

### Task 4.3: Cron แจ้งเตือนสมาชิกใกล้หมดอายุล่วงหน้า 3 วัน
- **ไฟล์ที่จะสร้าง:**
  - `src/app/api/cron/expiring-memberships/route.ts`
- **ไฟล์ที่จะแก้ไข:**
  - `vercel.json` (ใช้ไฟล์กลางร่วมกับ `02-platform-qa.md` และ `03-finance.md` โดยเพิ่ม entry สำหรับ path `/api/cron/expiring-memberships` ตั้งเวลา `0 2 * * *` UTC = 09:00 น. เวลาไทย — ห้ามเขียนทับของเดิม)
- **รายละเอียด:**
  - ตรวจ Header ด้วย guard ป้องกันค่า `undefined`: `if (!process.env.CRON_SECRET || req.headers.get("authorization") !== \`Bearer ${process.env.CRON_SECRET}\`) return NextResponse.json({ error: "unauthorized" }, { status: 401 })`
  - Query `memberships` ที่ `status = 'active'` และ `end_date = (current_date + interval '3 days')::date` (อิง Timezone `Asia/Bangkok`) พร้อม join `profiles(id, full_name, line_user_id)` และ `packages(name)`
  - ส่ง Flex Message `buildExpiringFlex` พร้อม `ref_key = "expiring_3d:${membership.id}:${membership.end_date}"` เพื่อกันส่งซ้ำหาก Cron ถูกยิงซ้ำ
- **Acceptance Test:**
  - ยิง `GET /api/cron/expiring-memberships` โดยไม่มี `CRON_SECRET` → ได้ `401`
  - สร้างข้อมูลทดสอบ `end_date = today + 3` → ยิง Cron ครั้งที่ 1 ส่งแจ้งเตือน 1 ครั้ง; ยิง Cron ครั้งที่ 2 → ถูกข้ามเพราะ `ref_key` ซ้ำ

### Task 4.4: หน้า Admin Broadcast ตามรุ่นอายุ และแจ้งเตือนกิจกรรม/ประกาศ
- **ไฟล์ที่จะสร้าง:**
  - `src/app/api/admin/line/broadcast/route.ts`
  - `src/app/admin/line/page.tsx`
  - `src/app/admin/line/broadcast-form.tsx`
- **รายละเอียด:**
  - `POST /api/admin/line/broadcast`: ตรวจสิทธิ์ `owner` / `finance` / `coach`, รับ `{ ageGroup, title, body, eventId? }`, นับจำนวนผู้รับที่มี `line_user_id`, ส่ง `notifyByAgeGroup(...)` และบันทึก `audit_logs`
  - UI `/admin/line` (ใช้ `AdminSidebar` จาก `02-platform-qa.md` และ `<Suspense>` / `export const instant = false` รองรับ `cacheComponents: true`): ฟอร์มเลือกกลุ่มเป้าหมาย (`ทั้งหมด`, `U8`, `U10`, `U12`, `U14`, `U16`, `ผู้ใหญ่`), แสดงจำนวนคนที่จะได้รับข้อความแบบ Real-time ก่อนกดส่ง, ตารางประวัติการส่งล่าสุดจาก `line_notifications` และลิงก์ไป `/admin/settings` สำหรับตั้งค่า Auto-Match v2
- **Acceptance Test:**
  - เลือกรุ่น `U12` → ระบบนับเฉพาะสมาชิก `age_group = 'U12'` ที่มี `line_user_id` และส่ง `multicast` เฉพาะกลุ่มนั้น
  - ผู้ใช้ role `member` เรียก `POST /api/admin/line/broadcast` → ได้ `403 Forbidden`

### Task 4.5: ระบบ Rich Menu (Template + Admin Setup)
- **ไฟล์ที่จะสร้าง:**
  - `src/lib/line/rich-menu.ts`
  - `src/app/api/admin/line/rich-menu/route.ts`
  - `public/line/rich-menu.png` (ภาพ 2500×843 px หรือ 2500×1686 px ตาม Layout 4 ช่อง)
- **รายละเอียด:**
  - `rich-menu.ts`: นิยามขนาด `2500x843` (4 ช่องแนวนอน หรือ 2x2):
    1. **บัตรสมาชิก & QR**: `uri` → `${NEXT_PUBLIC_APP_URL}/member`
    2. **ชำระค่าสมาชิก**: `uri` → `${NEXT_PUBLIC_APP_URL}/member` (หรือ `/member/pay`)
    3. **สถานะ & ตารางซ้อม**: `postback` → `action=my_status`
    4. **ผูกบัญชี / ช่วยเหลือ**: `uri` → `${NEXT_PUBLIC_APP_URL}/member/link-line`
  - `POST /api/admin/line/rich-menu`: ตรวจสิทธิ์ `owner`, เรียก LINE API สร้าง Rich Menu → อัปโหลด `public/line/rich-menu.png` → ตั้งเป็น Default Rich Menu (`POST /v2/bot/user/all/richmenu/{richMenuId}`) → บันทึก `richMenuId` ลง `settings`
  - เพิ่มปุ่ม "อัปเดต Rich Menu" ในหน้า `/admin/line`
- **Acceptance Test:**
  - แอดมินกด "อัปเดต Rich Menu" → ได้ `richMenuId` กลับมาและถูกตั้งเป็น Default บน LINE OA

---

## Phase 5: Payment v2 Auto-Match (หลัง Feature Flag `auto_match_enabled`) (~4 ชม.)

### Task 5.1: ตัวแปลงข้อความแจ้งเตือนธนาคาร (Bank Notification Parser)
- **ไฟล์ที่จะสร้าง:**
  - `src/lib/line/bank-parser.ts`
- **รายละเอียด:**
  - ฟังก์ชัน `parseBankNotification(rawText: string): ParsedBankTx | null` (Pure function):
    - รองรับรูปแบบข้อความแจ้งเตือนเงินเข้ายอดนิยมของไทย: **K PLUS (กสิกร)**, **SCB Easy**, **Krungthai NEXT**, **Bualuang (กรุงเทพ)**, และรูปแบบ PromptPay รับเงิน
    - สกัด: `amount` (ทศนิยม 2 ตำแหน่ง), `bankCode`, `transferredAt` (ISO/Date ถ้ามี), `senderName` (ถ้ามี), `refNo` (ถ้ามี)
    - คืน `null` ถ้าไม่ใช่รายการเงินเข้า (เช่น เงินออก/โฆษณา)
- **Acceptance Test:**
  - Unit tests อย่างน้อย 6 เคส (KBank เงินเข้า, SCB เงินเข้า, KTB เงินเข้า, BBL เงินเข้า, รายการเงินออกต้องคืน `null`, ข้อความทั่วไปต้องคืน `null`)

### Task 5.2: Webhook Auto-Match Engine (ทำงานเมื่อ `settings.auto_match_enabled === true`)
- **ไฟล์ที่จะสร้าง:**
  - `src/lib/line/auto-match.ts`
- **ไฟล์ที่จะแก้ไข:**
  - `src/app/api/line/webhook/route.ts` — เรียก `processBankNotification(rawText, sourceId)` เมื่อข้อความมาจาก `line_bank_feed_sources`
- **รายละเอียด:**
  1. อ่าน `settings` key `auto_match_enabled`:
     - ถ้าเป็น `false` → **ไม่ประมวลผลอัตโนมัติ** (ข้ามหรือบันทึก log เฉยๆ ตามหลัก Feature Flag ปิดไว้ก่อน)
  2. เรียก `parseBankNotification(rawText)` → ถ้าได้ข้อมูล ให้ insert ลง `bank_incoming` (`parse_status = 'pending'`)
  3. ค้นหา `invoices` ที่ `status IN ('unpaid', 'overdue')` และ `unique_amount = parsed.amount` (สร้างภายใน 14 วันล่าสุด):
     - **พบ 1 บิลตรงเป๊ะ:** เรียก RPC `auto_approve_invoice(inv.id, bankIn.id, parsed.amount, parsed.refNo)` → ส่ง Flex Message แจ้งสมาชิก (`buildPaymentApprovedFlex`)
     - **พบ 0 บิล (`unmatched`) หรือ >= 2 บิล (`ambiguous`):** อัปเดต `bank_incoming.parse_status` เป็น `'unmatched'` หรือ `'ambiguous'` และส่งแจ้งเตือนไปที่ `LINE_ADMIN_NOTIFY_TO` (ถ้าตั้งค่าไว้) เพื่อให้แอดมินตรวจสอบ
- **Acceptance Test:**
  - เมื่อ `auto_match_enabled = false`: ส่งข้อความเงินเข้าจากธนาคาร → บิลไม่ถูกปิดอัตโนมัติ
  - เมื่อ `auto_match_enabled = true` และมีบิลค้าง `unique_amount = 300.47` เพียง 1 บิล: ส่งข้อความเงินเข้า `300.47` → `invoices.status = 'paid'`, `payments.method = 'auto'`, `wallets.balance` เพิ่ม `300.47` และสมาชิกได้รับ LINE แจ้งเตือน
  - เมื่อมียอดซ้ำ 2 บิลหรือไม่มีบิลตรง: `bank_incoming.parse_status` เป็น `ambiguous` / `unmatched` และไม่มีการตัดบิลผิดคน

### Task 5.3: Admin Fallback Queue และสวิตช์เปิด/ปิด v2
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/bank-incoming/page.tsx`
  - `src/app/admin/bank-incoming/actions.ts`
- **ไฟล์ที่จะแก้ไข:**
  - `src/app/admin/settings/page.tsx` (หน้า Settings กลางจาก `05-app-member.md` / `02-platform-qa.md`) — เพิ่ม Toggle สวิตช์ `auto_match_enabled` และจัดการ `line_bank_feed_sources` (เฉพาะ role `owner`) โดยหน้า `/admin/line` จะลิงก์มาที่ `/admin/settings`
- **รายละเอียด:**
  - หน้า `/admin/bank-incoming` (ใช้ `AdminSidebar` จาก `02-platform-qa.md` และ `<Suspense>` / `export const instant = false`): แสดงรายการ `bank_incoming` ที่ `parse_status IN ('unmatched', 'ambiguous')` พร้อมปุ่ม:
    - **"จับคู่กับบิล"** (เลือกบิล `unpaid` หรือ `overdue` ที่แนะนำตามยอดใกล้เคียง แล้วเรียก `auto_approve_invoice`)
    - **"ละทิ้ง / ไม่ใช่ค่าสมาชิก"** (เปลี่ยน `parse_status = 'dismissed'` + `audit_logs`)
  - Toggle `auto_match_enabled` บันทึกลง `settings` + `audit_logs`
- **Acceptance Test:**
  - แอดมินเห็นรายการยอดโอนที่จับคู่ไม่ได้บน `/admin/bank-incoming` และกดจับคู่กับบิลด้วยมือได้สำเร็จ
  - `owner` สลับสวิตช์ `auto_match_enabled` ได้ และมีบันทึกใน `audit_logs`; `coach` / `member` ไม่มีสิทธิ์สลับสวิตช์

---

## สรุปไฟล์ทั้งหมดที่จะสร้างและแก้ไข

### สร้างใหม่
- `supabase/migrations/0006_line_and_auto_match.sql`
- `src/lib/line/verify.ts`
- `src/lib/line/client.ts`
- `src/lib/line/templates.ts`
- `src/lib/line/notify.ts`
- `src/lib/line/rich-menu.ts`
- `src/lib/line/bank-parser.ts`
- `src/lib/line/auto-match.ts`
- `src/app/api/line/webhook/route.ts`
- `src/app/api/line/link/route.ts`
- `src/app/api/cron/expiring-memberships/route.ts`
- `src/app/api/admin/line/broadcast/route.ts`
- `src/app/api/admin/line/rich-menu/route.ts`
- `src/app/member/link-line/page.tsx`
- `src/app/member/link-line/actions.ts`
- `src/app/member/link-line/link-code-card.tsx`
- `src/app/liff/link/page.tsx`
- `src/app/admin/line/page.tsx`
- `src/app/admin/line/broadcast-form.tsx`
- `src/app/admin/bank-incoming/page.tsx`
- `src/app/admin/bank-incoming/actions.ts`
- `public/line/rich-menu.png`

### แก้ไข
- `vercel.json` (เพิ่ม cron `/api/cron/expiring-memberships` ร่วมกับ `02-platform-qa.md` และ `03-finance.md`)
- `src/app/member/page.tsx` (ปุ่ม/สถานะเชื่อมต่อ LINE)
- `src/app/admin/actions.ts` (ส่งแจ้งเตือน LINE หลัง `verifyReauthCookie` + approve/reject RPC)
- `src/app/admin/settings/page.tsx` (Toggle `auto_match_enabled` และ `line_bank_feed_sources`)
- `package.json` (เพิ่ม `@line/liff` สำหรับ LIFF link)

---

## ลำดับการตรวจสอบก่อน Deploy (Verification Checklist)
1. ทดสอบ `npm run lint` และ `npm run build` ผ่าน 0 errors
2. ตรวจสอบ RLS ของ `line_link_codes`, `line_notifications`, `bank_incoming` ว่า `member` ไม่สามารถอ่านข้อมูลของคนอื่นได้
3. ยืนยัน `auto_match_enabled` เริ่มต้นเป็น `false` ใน Production จนกว่าแอดมินจะตั้งค่า `line_bank_feed_sources` และทดสอบ Parse ข้อความธนาคารจริงเรียบร้อยแล้ว
4. ตั้งค่า Webhook URL ใน LINE Developers Console เป็น `https://<domain>/api/line/webhook` และกด Verify ผ่าน HTTP 200
