# แผนการพัฒนา: Slice PLATFORM & QA — ระบบสมาชิกฟุตบอล คลองเรียน เอฟซี

> **เป้าหมาย**: วางโครงสร้างพื้นฐาน (Supabase, Vercel, Env, Seed, Backup), ระบบ UI กลาง (`shadcn/ui` + Layout/Navigation ฝั่งสมาชิกและแอดมินตาม Hybrid Design A+C), ความปลอดภัย (RLS Audit + PDPA), Monitoring, และระบบทดสอบอัตโนมัติ (Vitest + Playwright + GitHub Actions CI)
>
> **สถานะปัจจุบันของโค้ด (`C:\dev\klongrian-fc`)**:
> - Next.js `16.5.1` (App Router, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.1`, Tailwind v4 (`@tailwindcss/turbopack`), `@supabase/ssr` `0.12.7`
> - มี `src/proxy.ts` (แทน `middleware.ts`), `src/app/globals.css` (`@theme inline`), `src/app/layout.tsx` (`Noto_Sans_Thai`), `src/lib/promptpay.ts`
> - มี SQL migrations: `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_payments.sql`
> - ยังไม่มี `shadcn/ui`, ยังไม่มี Bottom Nav / Admin Sidebar, ยังไม่มี Vitest / Playwright / CI, ยังไม่มี `seed.sql`, ยังไม่มี PDPA consent
>
> **ประมาณการเวลารวม**: 5 เฟส · 14 งาน · ~21–27 ชั่วโมง

---

## สรุปเฟสและลำดับงาน

| เฟส | เนื้อหา | จำนวนงาน | ประมาณการ |
|---|---|---:|---:|
| **Phase P1** | Supabase Setup, Env Vars, Shared Admin Client, Seed Data & Backups | 4 | 4.5 ชม. |
| **Phase P2** | GitHub Repo, Vercel Deploy (`klongrian-fc.vercel.app`), Security Headers & Central `vercel.json` | 1 | 2.0 ชม. |
| **Phase P3** | Shared UI (`shadcn/ui`) & Hybrid Layout/Navigation (Member A + Admin C-pro) | 3 | 6.0 ชม. |
| **Phase P4** | Security Review (RLS Audit + `src/proxy.ts`), PDPA Consent & Monitoring | 3 | 6.0 ชม. |
| **Phase P5** | Testing Strategy (Vitest Unit, Playwright E2E, GitHub Actions CI) | 3 | 6.0 ชม. |

---

## Phase P1: Supabase Setup, Env Vars, Seed Data & Backups

### Task 1: ตั้งค่า Supabase Project, CLI Linking และรัน Migrations
- **ประมาณการ**: 1.5 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `supabase/config.toml` (สร้างผ่าน `npx supabase init`)
  - `docs/runbooks/supabase-setup.md` (คู่มือ setup สำหรับทีม)
- **ขั้นตอน**:
  1. สร้างโปรเจกต์บน Supabase Dashboard (Region: `ap-southeast-1` Singapore เพื่อความเร็วในไทย) แยก 2 โปรเจกต์: `klongrian-fc-staging` (Preview/Dev) และ `klongrian-fc-prod` (Production)
  2. เปิดใช้ Phone OTP / Email / LINE Login (Custom OIDC หรือ Edge Function) ใน **Authentication → Providers** และตั้ง Site URL เป็น `https://klongrian-fc.vercel.app` พร้อม Redirect URLs:
     - `http://localhost:3000/**`
     - `https://*-klongrian-fc.vercel.app/**`
     - `https://klongrian-fc.vercel.app/**`
  3. ติดตั้ง Supabase CLI และเชื่อมโปรเจกต์:
     ```powershell
     npx supabase init
     npx supabase link --project-ref <STAGING_PROJECT_REF>
     npx supabase db push
     ```
  4. ตรวจสอบว่าตารางทั้งหมดจาก `0001_init.sql` (`profiles`, `packages`, `memberships`, `invoices`, `payments`, `bank_incoming`, `wallets`, `categories`, `transactions`, `audit_logs`, `settings`) และ bucket `slips` + RPCs (`approve_payment`, `reject_payment`, `record_cash`) จาก `0002_payments.sql` ถูกสร้างครบถ้วน
- **Acceptance Test**:
  - รัน `npx supabase db diff --linked` แล้วไม่พบ schema drift
  - ตรวจสอบใน Supabase Storage ว่ามี bucket `slips` แบบ `public = false`

### Task 2: จัดการ Environment Variables (Local, Preview, Production) และ Shared Supabase Admin Client
- **ประมาณการ**: 0.5 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `.env.example` (อัปเดตให้ครบทุกตัวแปร)
  - `.env.local` (สำหรับเครื่อง dev — ห้าม commit, ตรวจสอบใน `.gitignore`)
  - `src/lib/supabase/admin.ts` (Shared Service-Role Client สำหรับ Server Actions / API Routes / Cron / Webhook เท่านั้น — ให้ Slice `line` และ `app-member` เรียกใช้ร่วมกัน ห้ามสร้างซ้ำ)
- **รายการ Environment Variables**:
  ```env
  # Supabase (Public)
  NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...

  # Supabase (Server-only — ห้ามใส่ NEXT_PUBLIC_)
  SUPABASE_SERVICE_ROLE_KEY=eyJ...

  # App URL & Feature Flags
  NEXT_PUBLIC_APP_URL=https://klongrian-fc.vercel.app
  NEXT_PUBLIC_APP_ENV=development # development | preview | production

  # LINE Messaging API (ใช้ใน Phase 4 / Monitoring Alerts)
  LINE_CHANNEL_ACCESS_TOKEN=
  LINE_CHANNEL_SECRET=
  LINE_ADMIN_GROUP_ID=

  # Monitoring (Sentry — Optional ในช่วงเริ่มต้น)
  NEXT_PUBLIC_SENTRY_DSN=
  SENTRY_AUTH_TOKEN=
  ```
- **การตั้งค่าบน Vercel**:
  - **Production**: ชี้ไปที่ `klongrian-fc-prod` Supabase + `NEXT_PUBLIC_APP_ENV=production`
  - **Preview / Development**: ชี้ไปที่ `klongrian-fc-staging` Supabase + `NEXT_PUBLIC_APP_ENV=preview`
- **Acceptance Test**:
  - รัน `git status` ยืนยันว่า `.env.local` ไม่ถูก track
  - ตรวจสอบ `src/lib/supabase/admin.ts` ว่า throw error ทันทีหากเรียกใช้งานโดยไม่มี `SUPABASE_SERVICE_ROLE_KEY` และไม่มี `NEXT_PUBLIC_` prefix บน key ดังกล่าว
  - ตรวจสอบว่าไม่ขาดค่า `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY` ตอน build

### Task 3: สร้าง Seed Data สำหรับ Dev / Staging / E2E
- **ประมาณการ**: 1.5 ชม.
- **ไฟล์ที่สร้าง**:
  - `supabase/seed.sql`
- **รายละเอียดข้อมูลจำลอง (idempotent ด้วย `on conflict do nothing`)**:
  1. สร้างผู้ใช้ทดสอบใน `auth.users` (สำหรับ local/staging เท่านั้น):
     - `owner@klongrian.test` (role: `owner`, ชื่อ: `คุณไจ๋ไจ๋ (เจ้าของชมรม)`)
     - `finance@klongrian.test` (role: `finance`, ชื่อ: `แอดมินการเงิน สมหญิง`)
     - `coach@klongrian.test` (role: `coach`, ชื่อ: `โค้ชเอก`)
     - `member1@klongrian.test` (role: `member`, ชื่อ: `ด.ช. ต้นกล้า คลองเรียน`, `age_group: U12`, `parent_name: คุณแม่สมใจ`, `bank_account_name: สมใจ ใจดี`)
     - `member2@klongrian.test` (role: `member`, ชื่อ: `นาย ภาคิน กองหน้า`, `age_group: Open`)
  2. อัปเดต `settings`: `promptpay_id = "0812345678"`, `auto_match_enabled = false`
  3. สร้าง `memberships` (สมาชิกที่ยัง active เหลือ 25 วัน สำหรับ `member1` และหมดอายุแล้วสำหรับ `member2`)
  4. สร้าง `invoices` (บิลค้างชำระของ `member1` ยอด `amount = 500.00`, `unique_amount = 500.17` และของ `member2` ยอด `300.23`)
  5. สร้าง `payments` ตัวอย่างสถานะ `pending` 1 รายการ เพื่อทดสอบคิวตรวจสลิปใน `/admin`
- **Acceptance Test**:
  - รัน `npx supabase db reset` (local) หรือรัน `seed.sql` บน staging ได้โดยไม่เกิด error
  - Login ด้วย `member1@klongrian.test` เห็นบัตรสมาชิก + บิล `฿500.17` บน `/member`
  - Login ด้วย `finance@klongrian.test` เห็นคิวรอตรวจใน `/admin`

### Task 4: แผนการสำรองข้อมูล (Backups & Disaster Recovery)
- **ประมาณการ**: 1.0 ชม.
- **ไฟล์ที่สร้าง**:
  - `scripts/backup-db.ps1` (สคริปต์สำรองข้อมูลด้วย `pg_dump` แบบ manual/scheduled)
  - `docs/runbooks/backup-restore.md`
- **มาตรการ**:
  1. **Supabase Automated Backups**: เปิด Daily Backup (เก็บ 7 วันใน Pro plan; ถ้ายังใช้ Free plan ให้รัน GitHub Action หรือ `scripts/backup-db.ps1` รายวันเก็บไฟล์ `.sql.gz` เข้ารหัสไว้ใน Google Drive / private S3)
  2. **Storage (`slips` bucket)**: เปิด versioning หรือ sync รายสัปดาห์สำหรับรูปสลิปและใบเสร็จรายจ่าย (ข้อมูลทางบัญชีต้องเก็บอย่างน้อย 5 ปี)
  3. **การทดสอบ Restore**: ทดสอบ restore ลง `klongrian-fc-staging` เดือนละ 1 ครั้ง
- **Acceptance Test**:
  - รัน `.\scripts\backup-db.ps1` ได้ไฟล์ `.sql` ที่มี schema + data ครบ และทดสอบ restore ลง local DB สำเร็จ

---

## Phase P2: GitHub Repo, Vercel Deploy, Environments & Central `vercel.json`

### Task 5: เชื่อม GitHub Repo, Vercel Deploy (`klongrian-fc.vercel.app`), Security Headers และ `vercel.json`
- **ประมาณการ**: 2.0 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `next.config.ts`
  - `vercel.json` (ไฟล์กลางของโปรเจกต์ — รวม Cron Jobs จาก Slice `finance` และ `line` เพื่อไม่ให้เขียนทับกัน)
- **ขั้นตอน**:
  1. สร้าง GitHub repository (private) และกำหนด branch strategy:
     - `main` → Auto-deploy ไปที่ **Production** (`https://klongrian-fc.vercel.app`)
     - `dev` / Pull Requests → Auto-deploy ไปที่ **Preview** (`https://klongrian-fc-git-*.vercel.app`)
  2. เปิด Branch Protection บน `main`: ต้องผ่าน CI checks (`lint`, `typecheck`, `vitest`, `build`) ก่อน merge
  3. เพิ่ม Security Headers ใน `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`)
  4. ตั้ง `images.remotePatterns` ให้รองรับ signed URLs ของ Supabase Storage (`*.supabase.co`)
  5. สร้าง `vercel.json` กลางเพื่อลงทะเบียน Cron Jobs ทั้งระบบ:
     - `/api/cron/monthly-invoices` (Slice `finance` — ทุกวันที่ 1 ของเดือน `0 1 1 * *` UTC)
     - `/api/cron/expiring-reminders` (Slice `line` — ทุกวัน `0 2 * * *` UTC)
- **หมายเหตุ**: งาน PWA (`src/app/manifest.ts`, `public/sw.js`, icons) ถูกแยกไปอยู่ใน Slice `app-member` (`docs/plan/05-app-member.md`) ทั้งหมดเพื่อไม่ให้ซ้ำซ้อน
- **Acceptance Test**:
  - เปิด `https://klongrian-fc.vercel.app` ได้ HTTP 200 และ redirect ไป `/login` เมื่อเข้า `/member`
  - เปิด PR ทดสอบ → Vercel สร้าง Preview URL และเชื่อมกับ `klongrian-fc-staging`
  - `vercel.json` validate ผ่าน JSON schema และมี cron ครบทั้ง 2 endpoints

---

## Phase P3: Shared UI Component Library (`shadcn/ui`) & Layout/Navigation

### Task 7: ติดตั้งและตั้งค่า `shadcn/ui` (Tailwind v4) ให้ตรงธีมสโมสร
- **ประมาณการ**: 2.0 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `components.json`
  - `src/lib/utils.ts` (`cn()` helper ด้วย `clsx` + `tailwind-merge`)
  - `src/app/globals.css` (เชื่อม CSS variables ของ `shadcn/ui` เข้ากับ `@theme inline` เดิม)
  - `src/components/ui/` — ติดตั้งคอมโพเนนต์พื้นฐาน: `button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `label.tsx`, `tabs.tsx`, `table.tsx`, `dialog.tsx`, `sheet.tsx`, `select.tsx`, `sonner.tsx` (toast), `skeleton.tsx`
- **ข้อกำหนดด้านดีไซน์ (จาก `COMPARISON.md`)**:
  - พื้นหลัง `#ffffff` / `#f6f9f7`, Primary `#16a34a` (`--color-primary-dark: #15803d` สำหรับปุ่ม/การ์ดที่มีตัวอักษรสีขาวขนาดเล็กเพื่อให้ contrast ผ่าน WCAG), Secondary `#1d4ed8`
  - ขนาดตัวอักษรเนื้อหาขั้นต่ำ `14px` (`text-sm`), ใช้ `text-xs` เฉพาะข้อมูล meta เท่านั้น
  - ปุ่มบนมือถือสูงอย่างน้อย `44px` (`min-h-11`)
  - ติดตั้ง `lucide-react` สำหรับไอคอนทั้งหมด
- **Acceptance Test**:
  - รัน `npm run build` ผ่านโดยไม่มี Tailwind v4 CSS error
  - คอมโพเนนต์ `Button`, `Card`, `Badge`, `Table`, `Dialog` render ถูกต้องตามธีมขาว-เขียว-น้ำเงิน

### Task 8: Member Layout & Bottom Navigation (Design A + Safe Area)
- **ประมาณการ**: 2.0 ชม.
- **ไฟล์ที่สร้าง / แก้ไข** *(Slice `platform-qa` เป็นเจ้าของไฟล์เหล่านี้ — Slice อื่นห้ามเขียนทับ)*:
  - `src/app/member/layout.tsx` (ใส่ `export const instant = false;` และครอบ `{children}` ด้วย `<Suspense>` เพื่อรองรับ `cacheComponents: true` ใน `next.config.ts`)
  - `src/components/member/bottom-nav.tsx`
  - `src/components/member/member-header.tsx`
- **รายละเอียด UI (อิง Design A-clean จาก `COMPARISON.md`)**:
  - Container หลักใช้ `mx-auto w-full max-w-md min-h-dvh flex flex-col pb-24` (แทน fixed `w-[390px]`)
  - **Bottom Navigation Bar** (`fixed bottom-0 inset-x-0 border-t bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]`):
    1. หน้าแรก (`/member`) — บัตรสมาชิก QR + เหลือ N วัน + บิลค้าง (พร้อมลิงก์ตรงไปหน้าบิล `/member/bills` และ `/member/pay/[id]`)
    2. ตารางซ้อม (`/member/schedule`) — ตารางซ้อมและแข่ง
    3. ประกาศ (`/member/announcements`) — ประกาศจากชมรม/โค้ช
    4. โปรไฟล์ (`/member/profile`) — ข้อมูลสมาชิก / ผู้ปกครอง / ประวัติบิล (`/member/bills`) / PDPA / เชื่อม LINE / ออกจากระบบ
  - ปุ่มแต่ละแท็บสูงอย่างน้อย `56px`, active state ใช้สี `#16a34a` (`text-primary`)
- **Acceptance Test**:
  - เปิดบน viewport `375x812` (iPhone) ไม่มี horizontal overflow, bottom nav ไม่บังเนื้อหาล่างสุด, active tab ไฮไลต์ตรง route ปัจจุบัน

### Task 9: Admin Layout & Sidebar Navigation (Design C-pro + A's Tokens)
- **ประมาณการ**: 2.0 ชม.
- **ไฟล์ที่สร้าง / แก้ไข** *(Slice `platform-qa` เป็นเจ้าของไฟล์เหล่านี้ — Slice อื่นห้ามเขียนทับ)*:
  - `src/app/admin/layout.tsx` (ใส่ `export const instant = false;` และครอบ `<Suspense>` รองรับ `cacheComponents: true`)
  - `src/components/admin/admin-sidebar.tsx`
  - `src/components/admin/admin-mobile-drawer.tsx` (ใช้ `Sheet` จาก shadcn สำหรับจอมือถือแอดมิน)
  - `src/app/admin/review-buttons.tsx` (เพิ่ม keyboard shortcuts: `A` = อนุมัติ, `R` = ปฏิเสธ, `J`/`K` = เลื่อนรายการ)
- **รายละเอียด UI (อิง Design C-pro + A's tokens จาก `COMPARISON.md`)**:
  - Desktop (`md:flex`): Sidebar ซ้ายกว้าง `240px` พื้นขาวขอบเทา, ปุ่มเมนู active พื้น `bg-accent-blue text-secondary` หรือ `bg-accent-green text-primary-dark`
  - เมนูครบทุก Slice แสดงตามบทบาท (`owner`, `finance`, `coach`):
    - **ตรวจสลิป & ภาพรวม** (`/admin`) — `owner`, `finance`
    - **สมาชิก** (`/admin/members`) — `owner`, `finance`, `coach`
    - **แพ็กเกจ** (`/admin/packages`) — `owner`, `finance`
    - **การเงิน & กระเป๋า** (`/admin/finance`) — `owner`, `finance`
    - **บิล & ค้างชำระ** (`/admin/finance/invoices`) — `owner`, `finance`
    - **รายงาน & Export** (`/admin/finance/reports`) — `owner`, `finance`
    - **ตารางซ้อม & กิจกรรม** (`/admin/events`) — `owner`, `coach`
    - **สแกนเช็กชื่อ** (`/coach/scan`) — `owner`, `coach`
    - **ประกาศ** (`/admin/announcements`) — `owner`, `coach`
    - **LINE OA & Broadcast** (`/admin/line`) — `owner`, `finance`
    - **ยอดเงินเข้า (v2)** (`/admin/bank-incoming`) — `owner`, `finance`
    - **Audit Log** (`/admin/audit-logs`) — `owner`, `finance`
    - **ตั้งค่า** (`/admin/settings`) — `owner`
  - Guard ใน `src/app/admin/layout.tsx` ตรวจ `role in ('owner', 'finance', 'coach')` ถ้าไม่ใช่ redirect ไป `/member`
- **Acceptance Test**:
  - Desktop `1280x800` แสดง Sidebar ด้านซ้ายครบทุกเมนู; Mobile `375x812` ซ่อน Sidebar และเปิดผ่านปุ่ม Hamburger Drawer ได้
  - กดปุ่ม `J`/`K` เลื่อนแถวสลิป และ `A`/`R` เรียก confirm/reject ได้ (เมื่อโฟกัสไม่ได้อยู่ใน `<input>`)

---

## Phase P4: Security Review (RLS Audit), PDPA Consent & Monitoring

### Task 10: Security Review & RLS Audit
- **ประมาณการ**: 2.5 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `supabase/migrations/0003_security_rls_fix.sql`
  - `src/proxy.ts` (อัปเดต `config.matcher` ให้ครอบคลุม `["/member/:path*", "/admin/:path*", "/coach/:path*", "/api/admin/:path*", "/api/coach/:path*"]` และตรวจ session/role เบื้องต้นสำหรับ API routes)
  - `tests/rls/rls-audit.test.ts` (หรือ SQL verification script `supabase/tests/rls_check.sql`)
- **ช่องโหว่ที่พบจากการตรวจ `0001_init.sql` และ `0002_payments.sql` ที่ต้องแก้ไขทันที**:
  1. **Privilege Escalation บน `profiles`**: Policy `upd_profile` ใช้ `using (id=auth.uid() or is_staff())` โดยไม่มี `with check` ทำให้สมาชิกอาจยิง API `update({ role: 'owner' })` ให้ตัวเองได้!
     - **ทางแก้**: เพิ่ม `BEFORE UPDATE` trigger ป้องกันไม่ให้ non-owner เปลี่ยนคอลัมน์ `role` และสร้าง helper functions กลางใน `0003_security_rls_fix.sql`:
       - `is_owner()`: ตรวจ `role = 'owner'` (สำหรับหน้าตั้งค่าสิทธิ์)
       - `is_club_staff()`: ตรวจ `role in ('owner', 'finance', 'coach')` (ให้ Slice `app-member` ใช้กับ `events`, `attendance`, `announcements` โดยไม่ต้องสร้างซ้ำ)
  3. **`record_cash` ใน `0002_payments.sql`**: บันทึก `amount` จาก `invoices.amount` แทน `unique_amount` หรือรับยอดจริง — ควรตรวจสอบให้ชัดและป้องกัน double-pay บน invoice ที่ `status = 'paid'` (มี `and status='unpaid'` แล้ว แต่ควรเพิ่ม partial unique index `payments(invoice_id) where status='approved'`)
  4. **Storage `slips` bucket**: ตรวจสอบว่าจำกัด MIME type (`image/jpeg`, `image/png`, `image/webp`) และขนาดไฟล์สูงสุด (`5MB`) เพื่อป้องกันการอัปโหลดไฟล์อันตราย
- **Acceptance Test**:
  - ทดสอบด้วย Supabase client ของ `member1`:
    - พยายาม `update({ role: 'owner' })` บน `profiles` ของตัวเอง → ต้องถูกปฏิเสธ (Error / ไม่เปลี่ยนค่า)
    - พยายาม `select` จาก `wallets`, `transactions`, `audit_logs`, `bank_incoming` → ต้องได้ 0 rows / Forbidden
    - พยายามเรียก `approve_payment(1)` → ต้องได้ error `'forbidden'`

### Task 11: ระบบความยินยอม PDPA (พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล)
- **ประมาณการ**: 2.0 ชม.
- **ไฟล์ที่สร้าง**:
  - `supabase/migrations/0004_pdpa_consent.sql`
  - `src/app/privacy/page.tsx` (หน้านโยบายความเป็นส่วนตัวภาษาไทย สำหรับชมรมฟุตบอลและข้อมูลเยาวชน/ผู้ปกครอง)
  - `src/components/pdpa-consent-modal.tsx` (แสดงอัตโนมัติหลัง login ครั้งแรกหากยังไม่ยินยอม หรือเวอร์ชันนโยบายอัปเดต)
  - `src/app/api/pdpa/consent/route.ts` (`POST` บันทึกความยินยอมพร้อม timestamp, IP/User-Agent, version)
  - `src/app/api/pdpa/export/route.ts` (`GET` ดาวน์โหลดข้อมูลส่วนบุคคลของตนเองเป็น JSON)
- **โครงสร้าง SQL (`0004_pdpa_consent.sql`)**:
  ```sql
  create table pdpa_consents (
    id bigserial primary key,
    user_id uuid not null references profiles(id) on delete cascade,
    policy_version text not null default '1.0',
    consent_marketing boolean not null default false,
    accepted_at timestamptz not null default now(),
    user_agent text
  );
  alter table pdpa_consents enable row level security;
  create policy pdpa_own_read on pdpa_consents for select using (user_id = auth.uid() or is_staff());
  create policy pdpa_own_insert on pdpa_consents for insert with check (user_id = auth.uid());
  ```
- **Acceptance Test**:
  - สมาชิกใหม่ login เข้า `/member` → เห็น Modal ขอความยินยอม PDPA พร้อมลิงก์อ่าน `/privacy`
  - กดยอมรับ → บันทึกลง `pdpa_consents` และไม่แสดงซ้ำเมื่อ reload
  - กดขอสำเนาข้อมูลที่ `/member/profile` → ดาวน์โหลด JSON ที่มีข้อมูล `profiles`, `memberships`, `invoices` ของตนเองได้

### Task 12: ระบบ Monitoring, Health Check และแจ้งเตือน Error
- **ประมาณการ**: 1.5 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `src/app/api/health/route.ts` (ตรวจการเชื่อมต่อ Supabase Postgres + คืนค่า `{ ok: true, db: "up", version, timestamp }`)
  - `src/app/layout.tsx` (เพิ่ม `@vercel/analytics` และ `@vercel/speed-insights`)
  - `sentry.client.config.ts`, `sentry.server.config.ts` (หรือ `src/lib/logger.ts` ที่ส่ง error ร้ายแรงเข้า LINE Admin Group ผ่าน `LINE_CHANNEL_ACCESS_TOKEN`)
- **การตั้งค่า Alerts**:
  - ตั้ง UptimeRobot / BetterStack ยิง `GET https://klongrian-fc.vercel.app/api/health` ทุก 5 นาที
  - ตั้ง Supabase Email Alert เมื่อ DB CPU > 80% หรือ Storage > 80%
- **Acceptance Test**:
  - เรียก `GET /api/health` ได้ HTTP `200` และ `db: "up"`
  - ทดสอบโยน error ใน server action → มี log พร้อม request context (ไม่รั่วข้อมูลลับ/token)

---

## Phase P5: Testing Strategy (Vitest, Playwright E2E, CI)

### Task 13: ตั้งค่า Vitest และ Unit Tests สำหรับ PromptPay & Matching Score
- **ประมาณการ**: 2.0 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `vitest.config.ts`
  - `package.json` (เพิ่ม `"test": "vitest run"`, `"test:watch": "vitest"`)
  - `src/lib/matching.ts` (แยกฟังก์ชัน `calculateMatchScore()` ออกจาก `src/app/admin/page.tsx` เพื่อให้เทสต์ได้โดยตรง)
  - `src/lib/promptpay.test.ts`
  - `src/lib/matching.test.ts`
- **กรณีทดสอบ (Test Cases)**:
  - `promptpay.test.ts`:
    1. เบอร์มือถือ 10 หลัก (`0812345678`) + ยอด `500.17` → tag `29` มี `0066812345678`, tag `54` มี `500.17`, checksum CRC-16 (4 ตัวท้าย) ถูกต้องตามมาตรฐาน EMVCo
    2. เลขบัตรประชาชน 13 หลัก → ใช้ sub-tag `02` แทน `01`
    3. ยอดเงินทศนิยม `.00` และ `.50` → format 2 ตำแหน่งเสมอ
  - `matching.test.ts`:
    1. ยอดตรง (`+50`) + เวลาภายใน 7 วัน (`+20`) + มี `slip_ref` (`+30`) = `100`
    2. ยอดไม่ตรง (`0`) + เวลาภายใน 7 วัน (`+20`) + ไม่มี `slip_ref` (`0`) = `20`
    3. ขอบเขต 7 วันพอดี และเกิน 7 วัน
- **Acceptance Test**:
  - รัน `npm test` ผ่าน 100% ทุก test case ภายใน < 5 วินาที

### Task 14: ตั้งค่า Playwright E2E สำหรับ Pay Flow และ Admin Review
- **ประมาณการ**: 2.5 ชม.
- **ไฟล์ที่สร้าง / แก้ไข**:
  - `playwright.config.ts`
  - `package.json` (เพิ่ม `"test:e2e": "playwright test"`)
  - `tests/e2e/fixtures/test-slip.png` (รูปภาพสลิปทดสอบขนาดเล็ก)
  - `tests/e2e/pay-flow.spec.ts`
- **สถานการณ์ทดสอบ E2E (`pay-flow.spec.ts`)**:
  1. **Member Pay Flow**:
     - Login เป็น `member1@klongrian.test` → Redirect ไป `/member`
     - เห็นบัตรสมาชิก + บิลค้างชำระ `฿500.17` → กด "จ่ายเลย" ไปที่ `/member/pay/[id]`
     - เห็น QR Code SVG + ปุ่มสลับแท็บ "เงินสด" (แสดงเลขบิล)
     - อัปโหลด `test-slip.png` → กด "ส่งสลิป" → สถานะเปลี่ยนเป็นรอตรวจ
     - ทดลองอัปโหลดรูปเดิมซ้ำ → ระบบแสดงข้อความ `"สลิปนี้เคยถูกใช้แล้ว ❌ กรุณาใช้สลิปใหม่"`
  2. **Admin Review Flow**:
     - Login เป็น `finance@klongrian.test` → เข้า `/admin`
     - เห็นสลิปของ `member1` ในตารางคิวตรวจ พร้อมคะแนน match score
     - กดอนุมัติ → รายการหายจากคิวรอตรวจ, ยอด Wallet บัญชีธนาคารเพิ่มขึ้น `500.17`, และบิลของ `member1` เปลี่ยนเป็น `paid`
- **Acceptance Test**:
  - รัน `npx playwright test` บน local/staging server ผ่านทุก step (Chromium + Mobile Chrome `Pixel 5` viewport)

### Task 15: ตั้งค่า GitHub Actions CI Pipeline
- **ประมาณการ**: 1.5 ชม.
- **ไฟล์ที่สร้าง**:
  - `.github/workflows/ci.yml`
- **ขั้นตอนใน CI (รันทุกครั้งที่ Push / Pull Request)**:
  1. `npm ci`
  2. `npm run lint` (`eslint`)
  3. `npx tsc --noEmit` (TypeScript strict check)
  4. `npm test` (Vitest unit tests)
  5. `npm run build` (Next.js production build check — ใช้ dummy public env vars)
  6. *(Optional job สำหรับ PR ที่ label `e2e` หรือ push เข้า `main`)*: รัน `npx playwright test` กับ Staging Supabase
- **Acceptance Test**:
  - เปิด Pull Request ทดสอบบน GitHub → Workflow `CI` รันครบทุก step และขึ้นสีเขียวทั้งหมดก่อน merge
